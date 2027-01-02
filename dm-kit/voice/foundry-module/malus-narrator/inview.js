// Malus Narrator: what one PC can see, in words (issue #25, Build 3, 2026-11-21; brief
// project-files/briefs/dm-in-chat.md, "Build 3: the DM says what the players see").
// Pure: no Foundry call in this file (view.js reads the map). Tested with node: tools/test/inview.test.mjs.
//
// A view: {pc, player, source: "screen" | "walls", others: [{name, dx, dy, seen}], lights?: [entry]}
//   dx, dy: yards from the PC's token, +x east, +y south (north is the top of the map)
//   reach, yd: in reach of the PC, and else how far, as npc.js apart measures it (a big token's middle is farther, #138)
//   seen:   the sender's own Foundry screen shows that token (or, source "walls", no wall stands between)
//   lights: the carried lights burning on that map (lights that burn down, issue #51: lights-engine.js entryOf),
//           one "Lights:" line at the end, so the DM remembers to move the time in a dark place
import { lightsLine } from "./lights-engine.js";

const COMPASS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
const dirOf = (dx, dy) => COMPASS[Math.round(((Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360) / 45) % 8];
const dist = (o) => o.yd ?? Math.hypot(o.dx, o.dy);
const yards = (o) => Math.max(1, Math.round(dist(o)));
const away = (o) => `${o.reach ? "in reach," : `${yards(o)} yd`} ${dirOf(o.dx, o.dy)}`;   // "3 yd east", "in reach, east"
const nearestFirst = (list) => [...list].sort((a, b) => dist(a) - dist(b));
const MAX_IN_VIEW = 8, MAX_OUT_OF_VIEW = 6, OUT_OF_VIEW_YD = 60, MAX_EXITS = 4;
export const BLOCK_MAX = 1000;          // "about 900 characters": a crowded map gives up its farthest lines first
const WHY = { wall: "no line of sight", hidden: "hidden" };   // not "wall between": the DM told of "past a wall, a watchman's lantern" (2026-11-21)

// Who they are, for the DM: "Pedlar woman (real name Wilma Rook; a stranger to the party)", "Ermenrich (known)",
// "Lambert, a PC". state comes from the token looks (looks-engine.js): "known", "stranger", or none (no card).
const NAME_MAX = 40;
const short = (s) => { const t = String(s ?? "").trim(); return t.length > NAME_MAX ? `${t.slice(0, NAME_MAX - 1)}…` : t; };
const counted = (o) => (o.n > 1 ? `${short(o.name)} x${o.n}` : short(o.name));   // "Market crowd x3"
function who(o) {
  const name = counted(o);
  if (o.pc) return `${name}, a PC`;
  if (o.state === "known") return `${name} (known)`;
  if (o.state !== "stranger") return name;
  const real = o.real && o.real.trim().toLowerCase() !== String(o.name).trim().toLowerCase() ? `real name ${short(o.real)}; ` : "";
  return `${name} (${real}a stranger to the party)`;
}
const where = (o) => [away(o), o.at, ...(o.down ?? [])].filter(Boolean).join(", ");

// the same person to the DM: same shown name, same real name, same standing with the party
const same = (o) => [o.pc ? "pc" : "", o.name, o.real ?? "", o.state ?? ""].join("|");

// Several who look the same (a crowd, two cousins) are one entry, counted, at the nearest one's place.
function grouped(list, key) {
  const out = [], by = new Map();
  for (const o of nearestFirst(list)) {
    const k = key(o), g = by.get(k);
    if (g) g.n += 1;
    else { const e = { ...o, n: 1 }; by.set(k, e); out.push(e); }
  }
  return out;
}
// the nearest ways out in sight; door(state) says how a door is shown ("locked", or "closed" to a player).
// A secret door is never one: the DM's alone, on the hidden line (the fourth PC step, 2026-11-21).
const exitsInSight = (view, door) => nearestFirst((view.exits ?? []).filter((e) => e.seen && !e.secret)).slice(0, MAX_EXITS)
  .map((e) => `${e.name}, ${away(e)}${e.door ? ` (${door(e.door)})` : ""}`).join("; ");
const secretDoors = (view) => nearestFirst((view.exits ?? []).filter((e) => e.secret)).slice(0, MAX_EXITS)
  .map((e) => `${e.name}, ${away(e)} (${e.name === "secret door" ? "" : "secret, "}${e.door ?? "closed"})`);
const SOURCE = {
  screen: (v) => `what ${v.player ? `${v.player}'s` : "the player's"} screen shows`,
  walls: () => "walls only: light and darkness are yours to judge",
};

// The DM's block: who the PC can see, nearest first, the ways out in sight, then (last) who and what is near but
// hidden from the PC. Yours alone: never read out.
export function inViewBlock(view) {
  const src = (SOURCE[view.source] ?? SOURCE.walls)(view);
  const head = `[In view of ${view.pc}, from Foundry (${src}). Facts, not typed by anyone. North is the top of the map.]`;
  if (view.noToken) return `${head}\n- ${view.pc} has no token on this map.`;
  const others = view.others ?? [];
  const seen = grouped(others.filter((o) => o.seen), (o) => `${same(o)}|${(o.down ?? []).join()}`);
  const hid = grouped(others.filter((o) => !o.seen && dist(o) <= OUT_OF_VIEW_YD), (o) => `${same(o)}|${o.why ?? ""}`);
  const ways = exitsInSight(view, (d) => d), secrets = secretDoors(view), lights = lightsLine(view.lights);
  const block = (inView, outOfView) => {
    const out = [head, ...seen.slice(0, inView).map((o) => `- ${who(o)}: ${where(o)}.`)];
    if (seen.length > inView) out.push(`- (${seen.length - inView} more in view, farther off: call status.)`);
    if (ways) out.push(`- Ways out in sight: ${ways}.`);
    // last, so every line above it is what the PC sees (the fourth PC step, 2026-11-21)
    if (hid.length || secrets.length) {
      const items = hid.slice(0, outOfView).map((o) => `${who(o)}, ${away(o)} (${WHY[o.why] ?? "not seen"})`);
      if (hid.length > outOfView) items.push(`and ${hid.length - outOfView} more`);
      out.push(`- Hidden from ${view.pc} (yours alone): ${[...items, ...secrets].join("; ")}.`);
    }
    if (lights) out.push(`- ${lights}.`);
    return out.join("\n");
  };
  // past BLOCK_MAX the farthest go first, in view down to three and out of view down to two
  let inView = MAX_IN_VIEW, outOfView = MAX_OUT_OF_VIEW, b = block(inView, outOfView);
  while (b.length > BLOCK_MAX && (inView > 3 || outOfView > 2)) {
    if (inView > 3 && (inView - 3 >= outOfView - 2)) inView -= 1; else outOfView -= 1;
    b = block(inView, outOfView);
  }
  return b;
}

// /look: the player's own card. Only what their screen shows, by the names the tokens show: never a real name,
// never whether someone is known, never anyone out of view or hidden, and a locked door is a closed door.
export function lookCard(view) {
  const title = `What ${view.pc} can see`;
  if (view.noToken) return { title, lines: [`${view.pc} has no token on this map.`] };
  const seen = grouped((view.others ?? []).filter((o) => o.seen), (o) => `${o.name}|${(o.down ?? []).join()}`);
  const lines = seen.map((o) => `${counted(o)}, ${where(o)}`);
  if (!lines.length) lines.push("Nobody else in sight.");
  const ways = exitsInSight(view, (d) => (d === "open" ? "open" : "closed"));
  if (ways) lines.push(`Ways out: ${ways}`);
  return { title, lines };
}

// ---------- who can be talked to (how each people and trade talks, #206; brief project-files/briefs/npc-speech.md) ----------
// The short list the bridge reads to hand the DM the right speech entry (panel/speech.py): everyone on the map a
// player's character can see, by the name the token shows, the actor's name, the species and the career. Never a
// player's character, nobody hidden, nobody down; the same person once, TALKERS_MAX at most.
// rows: [{name, actor, species, career, pc, hidden, seen, down}], down as the token's statuses.
export const TALKERS_MAX = 20;
const OUT = ["dead", "unconscious"];
export function talkers(rows) {
  const out = [], had = new Set();
  for (const r of rows ?? []) {
    if (!r || r.pc || r.hidden || !r.seen || (r.down ?? []).some((s) => OUT.includes(s))) continue;
    const row = { name: String(r.name ?? "").trim(), actor: String(r.actor ?? "").trim(),
      species: String(r.species ?? "").trim(), career: String(r.career ?? "").trim() };
    const key = `${row.name.replace(/\s+\d+$/, "")}|${row.actor}`.toLowerCase();      // "Orc 1" and "Orc 2" are one Orc
    if (!(row.name || row.actor) || had.has(key)) continue;
    had.add(key);
    out.push(row);
    if (out.length >= TALKERS_MAX) break;
  }
  return out;
}
