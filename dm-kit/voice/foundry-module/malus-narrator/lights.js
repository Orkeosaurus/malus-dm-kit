// Malus Narrator: lights that burn down, in Foundry (issue #51, 2026-11-23).
// Brief: project-files/briefs/lights-burn.md in the repo. The rule is the engine (lights-engine.js, pure, tested);
// this file is its hands in Foundry:
//   - the state of each carried light: on the actor of a linked token (a PC, a hireling with its own sheet), so it
//     follows the carrier from map to map; on the token of an unlinked NPC; on the AmbientLight of a light set down
//     (flags.world.malusLight, see lights-engine.js)
//   - the light on the map: every token of that carrier in its space shows the engine's light (Foundry's own light
//     and animations); a set-down light is a Foundry light at the carrier's spot, hidden when dark
//   - the sheet: only what it holds is lit for a PC or a hireling, and a fresh candle or torch or a Lamp Oil comes
//     off it (its quantity goes down; nothing is deleted); an NPC with none is given one, as the DM established
//   - one chat line to everyone when a PC's or a hireling's light is lit or refilled (decision 6: no meter after)
//   - globalThis.MalusLights: the Scene Maker's `light` (light()), the DM Helper's pass and status (settle(),
//     statusLine(), litThrough()) and the In view block (onScene())
//   - on the TABLE GM's window only: world time moving (a hand on the calendar) settles the lights of the space the
//     clock belongs to and sends the lines to the DM's next digest; a carrier's new token on a map gets its light.
//     The DM Helper's pass settles before it moves the clock, so this finds nothing left to say.
// Two spaces (space.js): a light's end time is in its own space's date. Lights are settled only for the space the
// world clock belongs to, never while space.js swaps the two dates. Campaign-neutral: no scene, actor or plot name.
import { setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM, onStart } from "./table.js";   // which window acts as the table (#135)
import * as E from "./lights-engine.js";
import { sceneSpace, activeSpace, modeOfSpace, isSandboxActor, CAMPAIGN_JOURNAL, SANDBOX_JOURNAL } from "./space.js";
import { isPC, isLent } from "./party.js";

const FLAG = E.FLAG;
const MACHINE = { "malus-narrator": { machine: true } };   // a post no person typed (chat-kind.js)
const lc = (s) => String(s ?? "").trim().toLowerCase();
const noCopy = (s) => String(s ?? "").replace(/\s*\(Tutorial\)\s*$/i, "").trim();
const jumping = () => !!globalThis.MalusSpace?.jumping;
const clone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
const pad = (n) => String(n).padStart(2, "0");
const spaceScenes = (space) => game.scenes.filter((s) => sceneSpace(s) === space && !s.getFlag?.("world", "buildBin"));

// ---------- the clock ----------
// the game time of a space now: the world's while the clock is that space's; else the time space.js parked or saved
export function spaceNow(space) {
  if (space === activeSpace()) return game.time.worldTime;
  const f = space === "campaign" ? game.journal.getName(CAMPAIGN_JOURNAL)?.getFlag("world", "dmHelperParked")
    : game.journal.getName(SANDBOX_JOURNAL)?.getFlag("world", "sandboxTime");
  return Number.isFinite(Number(f?.t)) ? Number(f.t) : null;
}
// "14:20", or "14:20 on 13 Brauzeit 2512" when not the day of `now` (Calendaria; else hours of a 24 hour day)
export function clock(t, now = game.time.worldTime) {
  try {
    const C = globalThis.CALENDARIA?.api, d = C.timestampToDate(t), n = C.timestampToDate(now);
    const hm = `${pad(d.hour)}:${pad(d.minute)}`;
    return d.year === n.year && d.month === n.month && d.day === n.day ? hm : `${hm} on ${C.formatDate(d)}`;
  } catch {
    const s = ((t % 86400) + 86400) % 86400, day = Math.floor(t / 86400) !== Math.floor(now / 86400);
    return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}${day ? ` on day ${Math.floor(t / 86400)}` : ""}`;
  }
}

// ---------- carriers ----------
// a token's carrier: the actor of a linked token, else the token itself
const actorCarrier = (actor, token = null) => ({ kind: "actor", doc: actor, actor, token });
const tokenCarrier = (t) => ({ kind: "token", doc: t, actor: t?.actor ?? null, token: t });
export function carrierOf(t) {
  const actor = t?.actorLink && t.actorId ? game.actors.get(t.actorId) ?? null : null;
  return actor ? actorCarrier(actor, t) : tokenCarrier(t);
}
const stateOf = (c) => c.doc.getFlag?.("world", FLAG) ?? null;
const nameOf = (c) => noCopy(c.token?.name || c.actor?.name || "Someone");
async function save(doc, st) { await doc.setFlag("world", FLAG, clone(st)); }
// the sheet's lights and Lamp Oil: {have: {kind: count}, items: {kind: [item]}}
export function sheetOf(actor) {
  const have = {}, items = {};
  for (const it of actor?.items ?? []) {
    const k = E.itemKind(it.name);
    if (!k) continue;
    const q = Number(it.system?.quantity?.value ?? 1);
    have[k] = (have[k] ?? 0) + Math.max(0, q);
    if (q >= 1) (items[k] ??= []).push(it);
  }
  return { have, items };
}
async function takeOne(sheet, k) {
  const it = sheet.items[k]?.[0];
  if (!it) return false;
  await it.update({ "system.quantity.value": Number(it.system?.quantity?.value ?? 1) - 1 });
  return true;
}
// a PC or a hireling can only light what the sheet holds (decision 4); anyone else the DM gave one
export function strictFor(actor) {
  if (!actor) return false;
  if (isPC(actor) || (actor.hasPlayerOwner && !isLent(actor))) return true;   // (a summoned creature lent to a player is no PC, #176)
  if (/hireling/i.test(actor.folder?.name ?? "")) return true;
  return [CAMPAIGN_JOURNAL, SANDBOX_JOURNAL].some((n) => (game.journal.getName(n)?.getFlag("world", "dmHelperLedger") ?? [])
    .some((h) => h.actorId === actor.id && h.status === "employed"));
}

// the tokens a carrier shows its light on: every token of a linked actor in its space, else the one token
function tokensOf(c, space) {
  if (c.kind === "token") return c.token ? [c.token] : [];
  const out = [];
  for (const s of spaceScenes(space)) for (const t of s.tokens) if (t.actorLink && t.actorId === c.doc.id) out.push(t);
  return out;
}
async function showOnTokens(tokens, cfg) {
  const by = new Map();
  for (const t of tokens) {
    if (E.sameLight(t.light, cfg)) continue;
    const s = t.parent;
    if (!by.has(s)) by.set(s, []);
    by.get(s).push({ _id: t.id, light: clone(cfg) });
  }
  for (const [s, ups] of by) await s.updateEmbeddedDocuments("Token", ups);
}
const showCarrier = (c, st, now, space) => showOnTokens(tokensOf(c, space), E.lightConfig(st, now));

// ---------- set-down lights ----------
const downState = (l) => l.getFlag?.("world", FLAG) ?? null;
const isDown = (l) => !!downState(l)?.down;
const downLights = (scene) => (scene?.lights ?? []).filter((l) => isDown(l) && !downState(l).gone);
const perPx = (s) => (Number(s?.grid?.distance) || 2) / (Number(s?.grid?.size) || 100);
const centre = (t, s) => { const g = Number(s?.grid?.size) || 100; return { x: t.x + (t.width ?? 1) * g / 2, y: t.y + (t.height ?? 1) * g / 2 }; };
const yardsApart = (s, a, b) => Math.hypot(a.x - b.x, a.y - b.y) * perPx(s);
const ambient = (cfg) => ({ config: clone(cfg), hidden: !(cfg.dim > 0) });
// a set-down light's state and the Foundry light that shows it, in one write
async function writeDown(l, st, cfg) {
  await l.parent.updateEmbeddedDocuments("AmbientLight", [{ _id: l.id, [`flags.world.${FLAG}`]: clone(st), ...ambient(cfg) }]);
}
async function placeDown(scene, token, st, now) {
  const p = centre(token, scene), cfg = E.lightConfig(st, now);
  const data = { x: Math.round(p.x), y: Math.round(p.y), walls: true, vision: false, ...ambient(cfg), flags: { world: { [FLAG]: clone(st) } } };
  const level = token.level ?? scene.initialLevel?.id ?? null;
  if (level) data.level = level;
  const reuse = (scene.lights ?? []).find((l) => downState(l)?.gone);     // a picked-up light's Foundry light, used again
  if (reuse) { await scene.updateEmbeddedDocuments("AmbientLight", [{ _id: reuse.id, ...data }]); return reuse.id; }
  const [made] = await scene.createEmbeddedDocuments("AmbientLight", [data]);
  return made?.id ?? null;
}
function downLabel(l) {
  const st = E.norm(downState(l));
  const src = st.lit?.source ?? Object.keys(st.left).find((k) => st.left[k] !== null) ?? "light";
  return `${st.down?.by ?? "someone"}'s ${E.SOURCES[src]?.name ?? src}`;
}
function findDown(scene, a) {
  const all = downLights(scene);
  if (a.id) return all.find((l) => l.id === a.id) ?? null;
  const want = lc(a.who);
  return all.find((l) => lc(downLabel(l)) === want) ?? all.find((l) => lc(downLabel(l)).includes(want)) ?? null;
}
// the lamps a carrier set down that still lie on a map of the space ({kind: [light]}): the lamp is there, not on
// the carrier's sheet to fill and light meanwhile (a candle or a torch already came off the sheet when it was lit)
function lampsDown(space, who) {
  const out = {};
  for (const s of spaceScenes(space)) for (const l of downLights(s)) {
    const st = E.norm(downState(l));
    if (st.down?.by !== who) continue;
    const k = st.lit?.source ?? Object.keys(st.left).find((x) => st.left[x] !== null);
    if (E.SOURCES[k]?.oil) (out[k] ??= []).push(l);
  }
  return out;
}

// ---------- every light of a space ----------
// [{c, st, seen, who}] carriers with a state, and [{l, st, seen, who}] set-down lights, on the space's scenes. A light
// burns on the clock of the space it was lit in (lit.space); a sandbox copy starts with none (sandbox.js).
// seen: the state as read, so a settle can tell that another GM window wrote it meanwhile.
function allLights(space, scene = null) {
  const carriers = [], downs = [];
  const one = (st) => ({ st, seen: JSON.stringify(st) });
  for (const a of game.actors ?? []) {
    const st = a.getFlag?.("world", FLAG);
    if (st?.lit && st.lit.space === space) carriers.push({ c: actorCarrier(a), ...one(st), who: noCopy(a.name) });
  }
  for (const s of scene ? [scene] : spaceScenes(space)) {
    for (const t of s.tokens) {
      if (t.actorLink) continue;
      const st = t.getFlag?.("world", FLAG);
      if (st?.lit && (st.lit.space ?? space) === space) carriers.push({ c: tokenCarrier(t), ...one(st), who: noCopy(t.name) });
    }
    for (const l of downLights(s)) { const st = downState(l); if (st.lit && (st.lit.space ?? space) === space) downs.push({ l, ...one(st), who: st.down?.by ?? "someone" }); }
  }
  return { carriers, downs };
}

// Settle every lit light of a space at game time `at` (default: now). Writes the states and the lights that changed.
// Returns [{at, line}] in time order. Nothing is settled for a space whose clock is not running, or while space.js
// swaps the dates. A state another GM window wrote while this one worked is left to that window (it said its line).
export async function settle(space = activeSpace(), at = null) {
  if (space !== activeSpace() || jumping()) return [];
  const t = Number.isFinite(at) ? at : game.time.worldTime;
  const out = [], line = (ev, who, down) => ({ at: ev.at, line: E.eventLine(ev, t, who, { down, clock: (x) => clock(x, t) }) });
  const { carriers, downs } = allLights(space);
  for (const { c, st, seen, who } of carriers) {
    const r = E.settle(st, t);
    if (!r.changed || JSON.stringify(stateOf(c)) !== seen) continue;
    await save(c.doc, r.st);
    await showCarrier(c, r.st, t, space);
    for (const ev of r.events) out.push(line(ev, who, false));
  }
  for (const { l, st, seen, who } of downs) {
    const r = E.settle(st, t);
    if (!r.changed || JSON.stringify(downState(l)) !== seen) continue;
    const next = r.st.lit || Object.values(r.st.left).some((v) => v !== null) ? r.st : { ...r.st, gone: true };   // a candle burnt away is gone
    await writeDown(l, next, E.lightConfig(next, t));
    for (const ev of r.events) out.push(line(ev, who, true));
  }
  return out.sort((x, y) => x.at - y.at);
}

// the entries for a "Lights:" line: the lit carried and set-down lights on one map
export function onScene(scene) {
  if (!scene) return [];
  const now = jumping() ? null : spaceNow(sceneSpace(scene));
  const out = [], seen = new Set();
  for (const t of scene.tokens) {
    const c = carrierOf(t);
    if (c.kind === "actor" && seen.has(c.doc.id)) continue;
    if (c.kind === "actor") seen.add(c.doc.id);
    const e = E.entryOf(stateOf(c), now, nameOf(c));
    if (e && e.left !== 0) out.push(e);
  }
  for (const l of downLights(scene)) { const st = downState(l), e = E.entryOf(st, now, st.down?.by ?? "someone", true); if (e && e.left !== 0) out.push(e); }
  return out;
}
export function statusLine(scene) {
  const line = E.lightsLine(onScene(scene));
  return line ? `${line}.` : "";
}
// "<PC>'s lantern, the torch <PC> set down": what burns in a space now (a long pass's first line)
export function litThrough(space = activeSpace()) {
  const now = spaceNow(space), { carriers, downs } = allLights(space);
  return E.litNames([...carriers.map(({ st, who }) => E.entryOf(st, now, who)), ...downs.map(({ st, who }) => E.entryOf(st, now, who, true))]
    .filter((e) => e && e.left > 0));
}

// ---------- the DM's verb: Scene Maker light ----------
function findToken(scene, who) {
  const want = lc(who), ts = scene.tokens;
  return ts.find((t) => t.id === who) ?? ts.find((t) => lc(t.name) === want) ?? ts.find((t) => lc(noCopy(t.name)) === want)
    ?? ts.find((t) => lc(t.name).startsWith(want)) ?? ts.find((t) => lc(t.actor?.name) === want) ?? null;
}
// "lantern lit, 3 h 10 min left, low" or "no lit light"
function litText(st, now) {
  const l = st.lit;
  if (!l) return "no lit light";
  const S = E.SOURCES[l.source], left = now === null ? null : E.timeLeft(l, now);
  const marks = [(now === null ? l.said === "low" : E.isLow(l, now)) && "low", l.turnedLow && "turned low", l.aimed && "aimed", l.shut && "shut"].filter(Boolean);
  return `${S.magic ? "Light spell" : S.name} lit, ${left === null ? "time as last set" : `${E.dur(left)} left`}${marks.length ? `, ${marks.join(", ")}` : ""}`;
}
function listText(space, scene) {
  const now = spaceNow(space), out = [`Lights on "${scene.name}"${now === null ? " (the other space's clock runs: times as last set)" : ""}:`];
  const seen = new Set();
  for (const t of scene.tokens) {
    const c = carrierOf(t);
    if (c.kind === "actor" && seen.has(c.doc.id)) continue;
    const st = stateOf(c);
    if (!st) continue;
    if (c.kind === "actor") seen.add(c.doc.id);
    const n = E.norm(st), who = nameOf(c);
    const used = Object.entries(n.left).filter(([, v]) => v !== null).map(([k, v]) => `${E.SOURCES[k].name} ${v > 0 ? `${E.dur(v)} left in it` : "dry"}`);
    out.push(`- ${who}: ${litText(n, now)}${used.length ? `; used, not lit: ${used.join(", ")}` : ""}.`);
  }
  for (const l of downLights(scene)) {
    const st = E.norm(downState(l));
    const near = scene.tokens.map((t) => ({ t, d: yardsApart(scene, centre(t, scene), l) })).sort((x, y) => x.d - y.d)[0];
    out.push(`- ${downLabel(l)}, set down${near ? ` ${Math.round(near.d)} yd from ${noCopy(near.t.name)}` : ""}: ${st.lit ? litText(st, now) : "out"} [${l.id}].`);
  }
  if (out.length === 1) out.push("- none: no carried or set-down light here.");
  return out.join("\n");
}
async function chat(line) {
  if (!line) return;
  try { await ChatMessage.create({ content: `<p>${String(line).replace(/[<>&]/g, (ch) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[ch])}</p>`, speaker: { alias: "Lights" }, flags: MACHINE }); }
  catch (e) { console.warn("Malus DM | lights: chat line", e); }
}

// light {who, source, low?, aimed?, shut?, minutes?, as?} | {who, source: "none"} | {who, low | aimed | shut} |
// {who, refill: true, from?} | {who, down: true} | {who, pick: true, id?} | {op: "list"}
export async function light(space, scene, a = {}) {
  if (!scene) return "light: no scene (give place, or open one first)";
  if (lc(a.op) === "list") return listText(space, scene);
  if (!a.who && !a.id) return "light needs who: the token carrying it (or op: \"list\").";
  if (space !== activeSpace()) return `Refused: the world clock is the ${activeSpace()}'s right now; a ${space} light is lit only on its own clock. Activate a ${space} scene first.`;
  if (jumping()) return "The clock is switching between the campaign and the sandbox: try again in a few seconds.";
  const now = game.time.worldTime;
  const before = await settle(space, now);              // a light that ran out while nobody looked goes first
  const head = before.length ? `${before.map((x) => x.line).join("\n")}\n` : "";
  const t = a.who ? findToken(scene, String(a.who)) : null;
  const src = lc(a.source ?? a.light ?? "");
  const none = src === "none" || src === "out" || a.out === true;
  if (!t) {
    const l = findDown(scene, a);
    if (!l) return `${head}light: no token "${a.who ?? a.id}" on "${scene.name}"${downLights(scene).length ? ` and no set-down light by that name (${downLights(scene).map(downLabel).join(", ")})` : ""}.`;
    if (!none) return `${head}${downLabel(l)} lies on the map: put it out with source: "none", or a PC picks it up (pick: true).`;
    const ds = E.norm(downState(l)), r = E.out(ds, { now, who: ds.down?.by ?? "someone" });
    if (!r.ok) return `${head}${downLabel(l)} (set down) is not lit.`;
    const kept = Object.values(r.st.left).some((v) => v !== null) ? r.st : { ...r.st, gone: true };   // a spell's light leaves nothing
    await writeDown(l, kept, E.DARK);
    return head + r.text.replace(" is out", " (set down) is out");
  }
  const c = carrierOf(t), who = nameOf(c), st = E.norm(stateOf(c));
  const actor = c.actor, sheet = sheetOf(actor), strict = strictFor(actor);
  const down = strict ? lampsDown(space, who) : {}, have = { ...sheet.have };
  for (const [k, ls] of Object.entries(down)) have[k] = Math.max(0, (have[k] ?? 0) - ls.length);
  const base = { now, space, who, have, strict };
  let r, from = null, fromSheet = null;
  if (a.pick === true) {
    const p = centre(t, scene);
    const near = downLights(scene).map((l) => ({ l, d: yardsApart(scene, l, p) })).sort((x, y) => x.d - y.d);
    const pickL = a.id ? near.find((x) => x.l.id === a.id) : near[0];
    if (!pickL) return `${head}No set-down light on "${scene.name}" for ${who} to pick up.`;
    if (pickL.d > E.REACH_YD + 0.5) return `${head}The nearest set-down light (${downLabel(pickL.l)}) is ${Math.round(pickL.d)} yards from ${who}: within ${E.REACH_YD} yards to pick it up.`;
    r = E.pickUp(st, downState(pickL.l), base);
    if (!r.ok) return head + r.text;
    await save(c.doc, r.st);
    await writeDown(pickL.l, r.down, E.DARK);
    await showCarrier(c, r.st, now, space);
    return head + r.text;
  }
  if (a.down === true) {
    r = E.setDown(st, base);
    if (!r.ok) return head + r.text;
    await save(c.doc, r.st);
    await showCarrier(c, r.st, now, space);
    const id = await placeDown(scene, t, r.down, now);
    return `${head}${r.text}${id ? ` [${id}]` : ""}`;
  }
  const want = E.sourceOf(src) ?? E.sourceOf(a.refill === true ? a.source : null);
  if ((a.refill === true || (src && !none)) && down[want]?.length && !(have[want] >= 1) && st.lit?.source !== want)
    return `${head}Refused: ${who}'s ${E.SOURCES[want].name} lies set down on "${down[want][0].parent.name}": pick it up (pick: true); the sheet holds no other.`;
  if (a.refill === true) {
    if (a.from) {
      const ft = findToken(scene, String(a.from));
      from = ft?.actor ?? game.actors.find((x) => lc(noCopy(x.name)) === lc(a.from) && isSandboxActor(x) === (space === "sandbox")) ?? null;
      if (!from) return `${head}refill: no "${a.from}" to take the Lamp Oil from.`;
      fromSheet = sheetOf(from);
    }
    const os = fromSheet ?? sheet;
    r = E.refill(st, { source: a.source }, { ...base, have: { ...have, "lamp oil": os.have["lamp oil"] ?? 0 }, oilFrom: from ? noCopy(from.name) : who });
    if (!r.ok) return head + r.text;
    if (r.use.oil) await takeOne(os, "lamp oil");
  } else if (none) {
    r = E.out(st, base);
  } else if (!src || (st.lit && sourceMatches(st, src) && ["low", "aimed", "shut"].some((k) => typeof a[k] === "boolean"))) {
    if (!["low", "aimed", "shut"].some((k) => typeof a[k] === "boolean")) {
      const e = E.entryOf(st, now, who);
      return `${head}${e ? E.lightsLine([e]) : `${who}: no lit light`}. light {who, source} lights one; source: "none" puts it out; low, aimed, shut, refill, down, pick change it.`;
    }
    r = E.setMode(st, { low: a.low, aimed: a.aimed, shut: a.shut }, base);
  } else {
    r = E.light(st, { source: src, minutes: a.minutes, as: a.as, low: a.low, aimed: a.aimed, shut: a.shut }, base);
    if (!r.ok) return head + r.text;
    if (r.use.item) await takeOne(sheet, E.sourceOf(src));
    if (r.use.oil) await takeOne(sheet, "lamp oil");
  }
  if (!r.ok) return head + r.text;
  await save(c.doc, r.st);
  await showCarrier(c, r.st, now, space);
  if (r.chat) await chat(r.chat);
  return head + r.text;
}
const sourceMatches = (st, src) => E.sourceOf(src) === st.lit.source;

// ---------- the table GM's window ----------
let pending = null, running = false, again = false;
async function tick() {
  pending = null;
  if (jumping()) { soon(); return; }
  if (!tableGM()) return;
  if (running) { again = true; return; }
  running = true;
  try {
    const space = activeSpace(), lines = await settle(space);
    const W = globalThis.DMHelperWatch;
    for (const { line } of lines) { if (W?.say) W.say(line, modeOfSpace(space)); }
    if (lines.length) console.log(`Malus DM | lights: ${lines.length} line(s) for the DM's digest`);
  } catch (e) { console.warn("Malus DM | lights: settle failed", e); }
  running = false;
  if (again) { again = false; soon(); }
}
function soon() { if (!pending) pending = setTimeout(tick, 1500); }
// a carrier's token put on a map (the party arriving somewhere new) wears the light it carries
async function onNewToken(td) {
  if (!tableGM() || !td?.actorLink) return;
  const actor = game.actors.get(td.actorId), st = actor?.getFlag?.("world", FLAG);
  if (!st?.lit || (st.lit.space ?? null) !== sceneSpace(td.parent)) return;
  const space = sceneSpace(td.parent), now = jumping() ? null : spaceNow(space);   // mid-swap: the light as last said
  await showOnTokens([td], E.lightConfig(st, now));
}

export function initLights() {
  if (globalThis.MalusLights) return;
  globalThis.MalusLights = { build: "lights 2026-11-23", light, settle, onScene, statusLine, litThrough, spaceNow, engine: E };
  if (!game.user.isGM) return;
  Hooks.on("updateWorldTime", () => { if (tableGM()) soon(); });
  Hooks.on("createToken", (td) => { onNewToken(td).catch((e) => console.warn("Malus DM | lights: new token", e)); });
  onStart(() => setTimeout(() => { if (tableGM()) soon(); }, 6000));       // time moved while no table GM was here
  console.log("Malus DM | lights ready");
}
