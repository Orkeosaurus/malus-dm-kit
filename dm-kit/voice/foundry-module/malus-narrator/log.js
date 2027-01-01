// Malus action log (2026-11-16). One GM client (the table GM, else whichever GM is on)
// writes a timestamped line for everything that happens in the world: chat and rolls,
// token moves, doors, lights, actor and item changes, effects, combat turns, scenes,
// journals shown, sounds, logins and pauses. Who did it is on every line.
// Files: Data/malus-log/YYYY-MM-DD_HHMM.md, one per Foundry load (rolls to a new part
// every 2000 lines). Uploaded through Foundry's own file upload a few seconds after
// each change, so nothing runs outside Foundry.
import { setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM } from "./table.js";   // which window acts as the table (#135)
const DIR = "malus-log";
const MAX_LINES = 2000;
const FLUSH_MS = 4000;
// yards a pixel by the scene's own scale on a map in yards (square grid build 2026-11-30); 2 yd per 100 px otherwise
const ypp = (scene) => { const d = Number(scene?.grid?.distance), z = Number(scene?.grid?.size); return d > 0 && z > 0 && /^(yd|yds|yard|yards)$/i.test(String(scene?.grid?.units ?? "").trim()) ? d / z : 2 / 100; };
const SKIP = /^(_stats|_id|sort|flags|_movementHistory|movementAction|ownership\.)/;

let lines = [], file = null, part = 1, dirty = false, timer = null;
const shadow = new Map();                  // uuid -> last known plain data, for old -> new

const pad = (n) => String(n).padStart(2, "0");
const stamp = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const fileName = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
};
const isLogger = () =>
  tableGM();
const who = (userId) => game.users.get(userId)?.name ?? "system";
const strip = (html, n = 300) => {
  const t = String(html ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n) + "..." : t;
};
const fmt = (v) => {
  if (v === undefined) return "-";
  if (v === null) return "none";
  if (typeof v === "object") { const s = JSON.stringify(v); return s.length > 120 ? s.slice(0, 120) + "..." : s; }
  const s = String(v); return s.length > 120 ? s.slice(0, 120) + "..." : s;
};
const flat = (o) => foundry.utils.flattenObject(o ?? {});
const getp = (o, k) => foundry.utils.getProperty(o ?? {}, k);
const sceneOf = (doc) => doc?.parent?.documentName === "Scene" ? doc.parent.name : null;
const label = (doc) => {
  const n = doc?.name || doc?.text || doc?.label || doc?.entryId && game.journal.get(doc.entryId)?.name;
  return n ? `"${n}"` : `${doc?.documentName ?? "?"} ${doc?.id ?? ""}`;
};

function write(text) {
  if (!isLogger()) return;
  const wt = game.time?.worldTime;
  lines.push(`- ${stamp()} ${text}`);
  dirty = true;
  if (!timer) timer = setTimeout(flush, FLUSH_MS);
  if (lines.length >= MAX_LINES) { flush(); lines = [header(++part, wt)]; }
}

// a clear-out on Dustin's word (dm-kit/build-test/clear-out, option malusClear) deletes thousands of old chat messages and
// binned leftovers at once: one line for all of it, not a line each
let cleared = 0;
function clearOut(opts, userId) {
  if (!opts?.malusClear) return false;
  if (!cleared++) setTimeout(() => { write(`[${who(userId)}] cleared out ${cleared} old chat messages and binned leftovers`); cleared = 0; }, 30000);
  return true;
}

function header(p, wt) {
  return `# Malus action log, ${file}${p > 1 ? ` (part ${p})` : ""}\n\nStarted ${new Date().toString()}. `
    + `World time ${wt ?? "?"}. Scene: ${game.scenes?.active?.name ?? "none"}.\n`
    + `Times are the PC's local time. Positions in yards from the map's top-left.\n`;
}

async function flush() {
  timer = null;
  if (!dirty || !isLogger()) return;
  dirty = false;
  const FP = foundry.applications?.apps?.FilePicker?.implementation ?? FilePicker;
  const name = `${file}${part > 1 ? `_part${part}` : ""}.md`;
  const blob = new File([lines.join("\n") + "\n"], name, { type: "text/markdown" });
  try { await FP.upload("data", DIR, blob, {}, { notify: false }); }
  catch (e) { console.error("Malus Log | upload failed", e); dirty = true; }
}

function remember(doc) { try { shadow.set(doc.uuid, doc.toObject()); } catch {} }

// "key old -> new" for every changed field the change set touched.
function diff(doc, changes) {
  const old = shadow.get(doc.uuid);
  const out = [];
  for (const [k, v] of Object.entries(flat(changes))) {
    if (SKIP.test(k) || k === "_id") continue;
    const before = getp(old, k);
    if (old && JSON.stringify(before) === JSON.stringify(v)) continue;
    out.push(`${k} ${fmt(before)} -> ${fmt(v)}`);
  }
  remember(doc);
  return out;
}

const yd = (px, scene) => Math.round(px * ypp(scene) * 10) / 10;

function tokenUpdate(token, changes, opts, userId) {
  const old = shadow.get(token.uuid);
  const bits = [];
  if ("x" in changes || "y" in changes) {
    // v14: during the hook token.x/y is still the animated position; _source has the real one.
    const nx = token._source?.x ?? token.x, ny = token._source?.y ?? token.y;
    const origin = opts?.movement?.[token.id]?.origin;     // v13+: where this move began
    const ox = origin?.x ?? old?.x ?? nx, oy = origin?.y ?? old?.y ?? ny;
    const sc = token.parent;
    const dist = Math.round(Math.hypot(nx - ox, ny - oy) * ypp(sc) * 10) / 10;
    bits.push(`moved ${dist} yd, (${yd(ox, sc)},${yd(oy, sc)}) -> (${yd(nx, sc)},${yd(ny, sc)})`);
  }
  if ("hidden" in changes) bits.push(changes.hidden ? "hidden" : "revealed");
  const rest = diff(token, Object.fromEntries(Object.entries(changes).filter(([k]) => !["x", "y", "hidden"].includes(k))));
  bits.push(...rest);
  if (bits.length) write(`[${who(userId)}] token ${label(token)} on ${sceneOf(token)}: ${bits.join("; ")}`);
}

function wallUpdate(wall, changes, opts, userId) {
  if ("ds" in changes) {
    const st = ["closed", "open", "locked"][changes.ds] ?? changes.ds;
    write(`[${who(userId)}] door ${wall.id} on ${sceneOf(wall)} (at ${yd(wall.c[0], wall.parent)},${yd(wall.c[1], wall.parent)}) now ${st}`);
    remember(wall);
  } else {
    const d = diff(wall, changes);
    if (d.length) write(`[${who(userId)}] wall ${wall.id} on ${sceneOf(wall)}: ${d.join("; ")}`);
  }
}

// what whispered to a PC (dark-voice.js, #187) is that player's alone: players read this log with a bug report
const words = (msg, n) => (msg.flags?.world?.malusWhisper?.voice ? "(its words are kept out of this log)" : strip(msg.content, n));

function chat(msg) {
  const speaker = msg.speaker?.alias || game.actors.get(msg.speaker?.actor)?.name || msg.author?.name || "?";
  const by = msg.author?.name ?? "?";
  const to = msg.whisper?.length ? ` (whisper to ${msg.whisper.map((id) => game.users.get(id)?.name ?? id).join(", ")})` : "";
  const blind = msg.blind ? " (blind)" : "";
  const bits = [];
  const r = msg.system?.testData?.result ?? msg.system?.test?.result;
  if (r) {
    const name = msg.system?.testData?.preData?.skillName || msg.system?.testData?.preData?.title || msg.flavor || "test";
    bits.push(`TEST ${strip(name, 60)}: rolled ${r.roll} vs ${r.target}, SL ${r.SL}, ${strip(r.outcome ?? r.description ?? "", 60)}`
      + (r.critical ? `, ${strip(r.critical, 40)}` : "") + (r.fumble ? `, ${strip(r.fumble, 40)}` : ""));
  }
  for (const roll of msg.rolls ?? []) { try { bits.push(`roll ${roll.formula} = ${roll.total}`); } catch {} }
  const text = words(msg, r ? 200 : 600);
  const flav = !r && msg.flavor ? `${strip(msg.flavor, 80)}: ` : "";
  write(`[${by}] chat${to}${blind} ${speaker}: ${flav}${bits.join("; ")}${bits.length && text ? " | " : ""}${text}`);
}

function combatUpdate(combat, changes, opts, userId) {
  if ("round" in changes || "turn" in changes) {
    const c = combat.combatant;
    write(`[${who(userId)}] combat round ${combat.round}, turn: ${c?.name ?? "?"}`);
  }
  const d = diff(combat, Object.fromEntries(Object.entries(changes).filter(([k]) => !["round", "turn"].includes(k))));
  if (d.length) write(`[${who(userId)}] combat: ${d.join("; ")}`);
}

// Generic create/update/delete for everything else worth knowing about.
const GENERIC = ["Actor", "Item", "ActiveEffect", "AmbientLight", "AmbientSound", "Tile", "Note", "Drawing",
  "MeasuredTemplate", "Region", "Scene", "JournalEntry", "JournalEntryPage", "Playlist", "PlaylistSound",
  "Combatant", "Macro", "RollTable", "User", "Folder", "Card", "Cards"];

function where(doc) {
  const p = doc.parent;
  if (!p) return "";
  if (p.documentName === "Scene") return ` on ${p.name}`;
  return ` on ${p.documentName.toLowerCase()} "${p.name}"`;
}

function generic(type) {
  const t = type.replace(/^Ambient/, "").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  Hooks.on(`create${type}`, (doc, opts, userId) => {
    remember(doc);
    let extra = "";
    if (doc.x !== undefined && doc.y !== undefined && doc.parent?.documentName === "Scene") extra = ` at (${yd(doc._source?.x ?? doc.x, doc.parent)},${yd(doc._source?.y ?? doc.y, doc.parent)})`;
    write(`[${who(userId)}] created ${t} ${label(doc)}${where(doc)}${extra}`);
  });
  Hooks.on(`update${type}`, (doc, changes, opts, userId) => {
    if (type === "Scene" && changes.active) write(`[${who(userId)}] switched the active scene to "${doc.name}"`);
    if (type === "JournalEntry" && changes.ownership) {
      const shown = Object.entries(doc.ownership).filter(([id, lvl]) => id !== "default" && lvl >= 2).map(([id]) => game.users.get(id)?.name).filter(Boolean);
      write(`[${who(userId)}] journal ${label(doc)} visible to: ${doc.ownership.default >= 2 ? "everyone" : shown.join(", ") || "GM only"}`);
    }
    const d = diff(doc, changes);
    if (d.length) write(`[${who(userId)}] ${t} ${label(doc)}${where(doc)}: ${d.join("; ")}`);
  });
  Hooks.on(`delete${type}`, (doc, opts, userId) => {
    shadow.delete(doc.uuid);
    if (clearOut(opts, userId)) return;
    write(`[${who(userId)}] deleted ${t} ${label(doc)}${where(doc)}`);
  });
}

export async function initLog() {
  const FP = foundry.applications?.apps?.FilePicker?.implementation ?? FilePicker;
  try { await FP.createDirectory("data", DIR, {}); } catch {}   // already there is fine
  // Snapshot everything now so the first change can show old -> new.
  for (const a of game.actors) { remember(a); for (const i of a.items) remember(i); for (const e of a.effects) remember(e); }
  for (const s of game.scenes) {
    remember(s);
    for (const coll of [s.tokens, s.walls, s.lights, s.sounds, s.tiles, s.notes, s.drawings]) for (const d of coll ?? []) remember(d);
    for (const t of s.tokens) { const a = t.actor; if (a && !a.isLinked) remember(a); }
  }
  for (const c of game.combats ?? []) remember(c);
  for (const j of game.journal) remember(j);

  Hooks.on("createChatMessage", (m) => chat(m));
  Hooks.on("updateChatMessage", (m, ch, o, userId) => { if ("content" in ch) write(`[${who(userId)}] chat message edited: ${words(m, 200)}`); });
  Hooks.on("deleteChatMessage", (m, o, userId) => clearOut(o, userId) || write(`[${who(userId)}] chat message deleted: ${words(m, 120)}`));
  Hooks.on("createToken", (t, o, userId) => { remember(t); write(`[${who(userId)}] placed token ${label(t)} on ${sceneOf(t)} at (${yd(t._source?.x ?? t.x, t.parent)},${yd(t._source?.y ?? t.y, t.parent)})${t.hidden ? " hidden" : ""}`); });
  Hooks.on("updateToken", tokenUpdate);
  Hooks.on("deleteToken", (t, o, userId) => { shadow.delete(t.uuid); write(`[${who(userId)}] removed token ${label(t)} from ${sceneOf(t)}`); });
  Hooks.on("createWall", (w, o, userId) => { remember(w); write(`[${who(userId)}] created ${w.door ? "door" : "wall"} ${w.id} on ${sceneOf(w)}`); });
  Hooks.on("updateWall", wallUpdate);
  Hooks.on("deleteWall", (w, o, userId) => write(`[${who(userId)}] deleted wall ${w.id} on ${sceneOf(w)}`));
  const counter = (c) => !!c?.flags?.["malus-narrator"]?.counter;   // the round counter outside a fight (#75 Build 2)
  Hooks.on("createCombat", (c, o, userId) => { remember(c); write(`[${who(userId)}] ${counter(c) ? "round counter opened" : "combat started"} on ${c.scene?.name ?? "?"}`); });
  Hooks.on("updateCombat", combatUpdate);
  Hooks.on("deleteCombat", (c, o, userId) => write(`[${who(userId)}] ${counter(c) ? "round counter closed" : "combat ended"} after round ${c.round}`));
  for (const t of GENERIC) generic(t);

  Hooks.on("userConnected", (u, on) => write(`${u.name} ${on ? "logged in" : "logged out"}`));
  Hooks.on("pauseGame", (p) => write(`game ${p ? "paused" : "unpaused"}`));
  Hooks.on("targetToken", (u, tok, on) => write(`[${u.name}] ${on ? "targets" : "untargets"} ${label(tok?.document)}`));
  Hooks.on("updateWorldTime", (t, dt) => { if (Math.abs(dt) >= 60) write(`world time advanced ${Math.round(dt / 60)} min (now ${t})`); });

  file = fileName();
  lines = [header(1, game.time?.worldTime)];
  write(`log started by ${game.user.name}'s client`);
  window.addEventListener("beforeunload", () => { if (dirty) flush(); });
  console.log("Malus Log | ready, writing to", `${DIR}/${file}.md`);
}
