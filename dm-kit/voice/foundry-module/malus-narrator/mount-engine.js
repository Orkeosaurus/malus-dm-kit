// Malus Narrator: owning and riding a mount, the pure half (mounts and skycraft #111, Build 1; brief
// project-files/briefs/mounts.md). No Foundry: mount.js passes everything in. Campaign-neutral: no scene, actor or
// player name here. Test: tools/test/mount-engine.test.mjs.
//   - which owned sheet an animal bought at the market is made from, and its name
//   - the seat: where a mount's token stands under its rider's (the WFRP4e system's own rule), and the carry that keeps
//     the two together when either is moved
//   - the squares beside a token, and whether two tokens touch (the panel's Mount button)
//   - an owned animal's state (ridden, led, left at a place) and the panel's buttons for it
//   - a day's care by the book (Up in Arms, "Mounted Combat": Animal Care, neglect)
//   - the riding pace and how long an animal keeps it (Enemy in Shadows Companion, "Driving and Riding"), and a journey's
//     riders (who rides, the slowest, whether the Stages halve)
// Build 2 (mounted fights, at the end of this file): a mount's training, when it throws its rider, a Broken mount
// calmed or bolting, the one Advantage pool, a Shock Cavalry ride-through, the fight's buttons and lines

import { astounding } from "./tests-engine.js";

export const BUILD = "mounts B2, flying mounts #214 2027-01-02, a Fumble is Astounding #159 2026-12-31, after a spell's steeds #176 B1 r1, after a team in harness, boats #131 B3 2026-12-27 d";
export const FLAG = "malusMount";      // on an owned animal's actor: {owner, state, place, carer, item, space, neglect, made}
export const STATES = ["ridden", "led", "left", "hitched"];   // hitched: in harness to a vehicle (vehicle-own.js)
const lc = (s) => String(s ?? "").trim().toLowerCase();
export const norm = (s) => lc(s).replace(/[’']/g, "'").replace(/\s+/g, " ");
export const first = (s) => String(s ?? "").replace(/\s*\(tutorial\)\s*$/i, "").trim().split(/\s+/)[0] || "Someone";

// ---------------------------------------------------------------- the animal's sheet (decision: by name)
// Each animal comes from its owned sheet: Enemy in Shadows for those on the price list, Up in Arms for the Destrier (only
// there), the Core bestiary last. An item bought at the market (the Core container, or the Enemy in Shadows trapping) is
// an animal when one of these packs has a creature sheet of exactly its name.
export const PACK_TITLE = { "wfrp4e-eis.actors": "Enemy in Shadows Companion", "wfrp4e-up-in-arms.actors": "Up in Arms", "wfrp4e-core.actors": "Core Rulebook" };
export const SHEET_PACKS = Object.keys(PACK_TITLE);   // in this order: the first pack with the name wins
// a market name that is not a sheet's own: Core's "Hunting Dog" is Enemy in Shadows' "Dog"
// and Enemy in Shadows' trapping "Donkey or Mule" is its Donkey (the Core list sells the Mule by its own name)
export const ALIASES = { "hunting dog": "dog", "donkey or mule": "donkey" };
// The DM's "steed" line alone (#214) reads the Imperial Zoo's sheets too, after the others: no market sells from it
export const ZOO = "wfrp4e-zoo.actors";
export const STEED_PACKS = [...SHEET_PACKS, ZOO];
// index: [{pack, id, name, type}] (the owned Actor packs' indexes) -> the entry the animal is made from, or null
export function sheetFor(name, index, packs = SHEET_PACKS) {
  const n = ALIASES[norm(name)] ?? norm(name);
  if (!n) return null;
  for (const pack of packs) {
    const hit = (index ?? []).find((e) => e.pack === pack && e.type === "creature" && norm(e.name) === n);
    if (hit) return hit;
  }
  return null;
}
// a thing bought: an animal when it is a container or a trapping with a sheet of its name
export const ANIMAL_ITEM_TYPES = new Set(["container", "trapping"]);
export function animalOf(item, index) {
  if (!item || !ANIMAL_ITEM_TYPES.has(item.type)) return null;
  return sheetFor(item.name, index);
}
// "Did you mean": the sheets whose name holds a word of this one (a refusal names them)
export function nearSheets(name, index, packs = SHEET_PACKS) {
  const words = norm(name).split(/[^a-z]+/).filter((w) => w.length > 2 && !["the", "and"].includes(w));
  return [...new Set((index ?? []).filter((e) => packs.includes(e.pack) && e.type === "creature"
    && words.some((w) => norm(e.name).includes(w))).map((e) => e.name))].slice(0, 6);
}
export const animalName = (pc, sheet) => `${first(pc)}'s ${sheet}`;
// that name, or with the first number nobody has: a team bought at once is "... Horse", "... Horse 2"
export function freeName(name, taken = []) {
  const has = new Set(taken.map(lc));
  let n = 1;
  while (has.has(lc(n > 1 ? `${name} ${n}` : name))) n++;
  return n > 1 ? `${name} ${n}` : name;
}
// a thing bought that reads as an animal but has no sheet: refused, and the digest says so
export const ANIMAL_WORDS = /\b(horse|pony|mule|donkey|destrier|warhorse|ox|oxen|dog|hound|boar|wolf|demigryph|griffon|pegasus|squig|spider|camel|mount)\b/i;
export const looksAnimal = (item) => !!item && ANIMAL_ITEM_TYPES.has(item.type) && ANIMAL_WORDS.test(String(item.name ?? "")) && !/\b(saddle|harness|barding|feed|fodder|shoe|whistle|collar|leash)\b/i.test(String(item.name ?? ""));
// A mount broken to the saddle (#214): a sheet's data with Trained (Broken, Mount) on, (War) too with war, beside whatever
// training it had switched on. One Trained trait comes out of it, whichever way the sheet kept its words; what a book offers
// as a choice and nobody took stays out. data: an actor's toObject() -> the same, changed
export function breakIn(data, { war = false } = {}) {
  const items = data.items ?? [], off = new Set(data.system?.excludedTraits ?? []);
  const mine = items.filter((i) => i.type === "trait" && /^trained\b/i.test(String(i.name ?? ""))), on = mine.filter((i) => !off.has(i._id) && i.system?.disabled !== true);
  const words = [];
  const add = (w) => { const s = String(w ?? "").trim(); if (s && !words.some((x) => norm(x) === norm(s))) words.push(s); };
  for (const i of on) for (const w of `${i.system?.specification?.value ?? ""},${/\(([^)]*)\)/.exec(i.name)?.[1] ?? ""}`.split(/[,;/]+/)) add(w);
  for (const w of ["Broken", "Mount", ...(war ? ["War"] : [])]) add(w);
  const base = on[0] ?? mine[0] ?? { name: "Trained", type: "trait", system: {} };
  const one = { ...base, name: "Trained", system: { ...base.system, disabled: false, specification: { ...(base.system?.specification ?? {}), value: words.join(", ") } } };
  data.items = [...items.filter((i) => !mine.includes(i)), one];
  if (data.system?.excludedTraits) data.system.excludedTraits = data.system.excludedTraits.filter((i) => !mine.some((t) => t._id === i));
  return data;
}
// its training in words, as the line tells it: "Trained (Broken, Mount, War)"
export const trainedWords = (data) => { const t = (data.items ?? []).find((i) => i.type === "trait" && i.name === "Trained"); return t ? `Trained (${t.system?.specification?.value ?? ""})` : "untrained"; };
// A Core sheet whose Move is not the book's: the Griffon's is 6 (Core p. 321; the Zoo's sheet has it so), its Foundry sheet says 4
const BOOK_MOVE = { "wfrp4e-core.actors": { griffon: 6 } };
export function byTheBook(data, sheet = {}) {
  const move = BOOK_MOVE[sheet.pack]?.[norm(sheet.name)], d = data.system?.details?.move;
  if (move && d) d.value = move;
  return data;
}
// The Up in Arms "Hit Location - Quadruped" table (the system key `quadruped`) is for an animal on four legs
export const FOUR_LEGS = /\b(horse|pony|mule|donkey|destrier|warhorse|ox|dog|boar|hog|wolf|demigryph)\b/i;
export const fourLegged = (name) => FOUR_LEGS.test(String(name ?? ""));
export const QUADRUPED = "quadruped";

// ---------------------------------------------------------------- sizes (game.wfrp4e.config.actorSizeNums)
export const SIZES = ["tiny", "ltl", "sml", "avg", "lrg", "enor", "mnst"];
export const sizeStep = (key) => { const i = SIZES.indexOf(String(key ?? "avg")); return i < 0 ? 3 : i; };
// a sheet's data not made an actor yet: its Size trait tells, since the Imperial Zoo's and some of Up in Arms' store "avg"
// beside it and the system reads the trait only once the actor is there (seen on the PC, 2027-01-01)
const SIZE_WORDS = { tiny: "tiny", little: "ltl", small: "sml", average: "avg", large: "lrg", enormous: "enor", monstrous: "mnst" };
export function sizeOfData(data = {}) {
  const off = new Set(data.system?.excludedTraits ?? []);
  const t = [...(data.items ?? [])].find((i) => i.type === "trait" && /^size\b/i.test(String(i.name ?? "")) && !off.has(i._id) && i.system?.disabled !== true);
  return SIZE_WORDS[norm(t?.system?.specification?.value || /\(([^)]*)\)/.exec(t?.name ?? "")?.[1] || "")] ?? String(data.system?.details?.size?.value ?? "avg");
}
// a mount must not be smaller than its rider (the system's sheet drop refuses it too)
export const mayRide = (riderSize, mountSize) => sizeStep(mountSize) >= sizeStep(riderSize);
// Which Ride a Test on a mount asks for (#214): the speciality that names it (Ride (Pegasus) on a Pegasus), when its rider has
// it; with several and none of them its own, Ride (Horse), since a bare "Ride" finds a speciality only where there is one.
// skills: the rider's skill names; names: every name the mount goes by, in one string -> a skill's name | null (plain Ride)
export function rideFor(skills = [], names = "") {
  const all = skills.map((s) => ({ s: String(s), of: /^ride\s*\((.+)\)$/i.exec(String(s).trim())?.[1]?.trim().toLowerCase() })).filter((x) => x.of);
  const own = all.find((x) => x.of !== "horse" && String(names).toLowerCase().includes(x.of));
  return (own ?? (all.length > 1 ? all.find((x) => x.of === "horse") : null))?.s ?? null;
}
// A fall from a mount (Up in Arms, "My Province for a Horse!"): 2 yards, and 1 more for each size step above Average
// (a Large horse: 3 yards)
export const fallYards = (mountSize) => 2 + Math.max(0, sizeStep(mountSize) - sizeStep("avg"));

// ---------------------------------------------------------------- the seat and the carry
// WFRP4e's own rule (its createToken and updateToken hooks, and the token HUD's horse button): the rider's token is at
// the mount's top-left corner; when rider and mount are one size the mount stands a quarter square down and right of
// it. The rider's corner is the pair's anchor. A, B: top-left corners in pixels; S the square's size.
export function seat(rider, sameSize, S) {
  const k = sameSize ? (Number(S) || 100) / 4 : 0;
  return { x: Number(rider.x) + k, y: Number(rider.y) + k };
}
// Are the two where the seat puts them? Within a third of a square: the system's own carry (its hook may run on another
// window, one update before or after ours) and the HUD's button (rider on the mount's corner) count as in place.
export function inPlace(rider, mount, sameSize, S) {
  const s = seat(rider, sameSize, S), tol = (Number(S) || 100) / 3;
  return Math.abs(Number(mount.x) - s.x) <= tol && Math.abs(Number(mount.y) - s.y) <= tol;
}
// After one of the two moved (by a drag, the arrow keys, a walk, code): the moves that put them together again, in order.
//   moved "rider": the mount comes to the rider's seat.
//   moved "mount": the mount stays where it was put and the rider comes to the corner whose seat it is (one size: a
//   quarter square up and left of the mount), so a dragged mount never creeps off its square.
// -> [] when they are in place, else [{who: "rider" | "mount", x, y}]
export function carry({ moved, rider, mount, sameSize, S }) {
  if (inPlace(rider, mount, sameSize, S)) return [];
  if (moved === "rider") { const s = seat(rider, sameSize, S); return [{ who: "mount", x: s.x, y: s.y }]; }
  const k = sameSize ? (Number(S) || 100) / 4 : 0;
  return [{ who: "rider", x: Number(mount.x) - k, y: Number(mount.y) - k }];
}

// After the rider moved, the pair counted in place but the mount not exactly on the seat (the system's hook or a move
// that was snapped after the carry, e.g. an arrow key's step shifted then snapped: PC run 1, 2026-12-17, the horse 4 px
// off the rider and drifting with each step): the mount alone goes exactly onto the seat. Never the rider.
// -> null, or {who: "mount", x, y}
export function settle({ rider, mount, sameSize, S }) {
  if (!inPlace(rider, mount, sameSize, S)) return null;
  const s = seat(rider, sameSize, S);
  if (Number(mount.x) === s.x && Number(mount.y) === s.y) return null;
  return { who: "mount", x: s.x, y: s.y };
}

// ---------------------------------------------------------------- beside
// box: a token's {x, y, w, h} (top-left and size in pixels); size: {w, h} of the token to put beside it. The top-left
// corners on the squares round the box, nearest first (ring 1: touching it; then ring 2), each side's middle first.
export function besideSpots(box, size, S, rings = 2) {
  const s = Number(S) || 100, w = Number(size?.w) || s, h = Number(size?.h) || s;
  const bx = Number(box.x), by = Number(box.y), bw = Number(box.w) || s, bh = Number(box.h) || s;
  const cx = bx + bw / 2, cy = by + bh / 2, out = [], seen = new Set();
  for (let r = 1; r <= rings; r++) {
    const x0 = bx - w - (r - 1) * s, x1 = bx + bw + (r - 1) * s, y0 = by - h - (r - 1) * s, y1 = by + bh + (r - 1) * s;
    const ring = [];
    for (let x = x0; x <= x1; x += s) for (let y = y0; y <= y1; y += s) {
      const edge = x === x0 || x === x1 || y === y0 || y === y1;
      if (!edge) continue;
      const k = `${x},${y}`;
      if (seen.has(k)) continue;
      seen.add(k);
      ring.push({ x, y, d: Math.hypot(x + w / 2 - cx, y + h / 2 - cy) });
    }
    ring.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
    out.push(...ring.map(({ x, y }) => ({ x, y })));
  }
  return out;
}
// two boxes overlap (a token on a square another's box covers)
export const overlaps = (a, b) => Number(a.x) < Number(b.x) + Number(b.w) - 1 && Number(b.x) < Number(a.x) + Number(a.w) - 1
  && Number(a.y) < Number(b.y) + Number(b.h) - 1 && Number(b.y) < Number(a.y) + Number(a.h) - 1;
// beside: the boxes touch or overlap, a diagonal corner too (no square between them)
export function touching(a, b, S) {
  const s = (Number(S) || 100) * 0.5;
  return Number(a.x) <= Number(b.x) + Number(b.w) + s && Number(b.x) <= Number(a.x) + Number(a.w) + s
    && Number(a.y) <= Number(b.y) + Number(b.h) + s && Number(b.y) <= Number(a.y) + Number(a.h) + s;
}

// Does a wall that stops feet stand between two points? walls: Foundry's wall data ({c: [x1, y1, x2, y2], move, door,
// ds}); an open door lets feet through (CONST.WALL_DOOR_STATES: 0 closed, 1 open, 2 locked)
const cross = (p, q, c) => {
  const [x1, y1, x2, y2] = c.map(Number), d = (ax, ay, bx, by) => ax * by - ay * bx;
  const rx = q.x - p.x, ry = q.y - p.y, sx = x2 - x1, sy = y2 - y1, den = d(rx, ry, sx, sy);
  if (Math.abs(den) < 1e-9) return false;
  const t = d(x1 - p.x, y1 - p.y, sx, sy) / den, u = d(x1 - p.x, y1 - p.y, rx, ry) / den;
  return t > 1e-6 && t < 1 - 1e-6 && u >= -1e-6 && u <= 1 + 1e-6;
};
export const stopsFeet = (w) => !!w && Number(w.move ?? 20) !== 0 && !(Number(w.door) && Number(w.ds) === 1);
export const wallBetween = (p, q, walls = []) => walls.some((w) => stopsFeet(w) && Array.isArray(w.c) && cross(p, q, w.c));
// The nearest free spot beside a box for a token of `size`: inside the map's bounds, on no other token's squares
// (taken: their boxes), with no wall between the box's middle and the spot's. fits(box): what else it must be, dry ground
// or water beside a boat (boat.js). -> {x, y} (top-left) | null
export function freeBeside({ box, size, S, bounds = null, taken = [], walls = [], rings = 3, fits = null }) {
  const s = Number(S) || 100, w = Number(size?.w) || s, h = Number(size?.h) || s;
  const mid = { x: Number(box.x) + (Number(box.w) || s) / 2, y: Number(box.y) + (Number(box.h) || s) / 2 };
  for (const p of besideSpots(box, { w, h }, s, rings)) {
    const b = { x: p.x, y: p.y, w, h };
    if (bounds && (p.x < bounds.x || p.y < bounds.y || p.x + w > bounds.x + bounds.w || p.y + h > bounds.y + bounds.h)) continue;
    if (taken.some((t) => overlaps(b, t)) || (fits && !fits(b))) continue;
    if (wallBetween(mid, { x: p.x + w / 2, y: p.y + h / 2 }, walls)) continue;
    return { x: p.x, y: p.y };
  }
  return null;
}

// ---------------------------------------------------------------- an owned animal's state
// {owner, state, place, carer, item, space, neglect, made, hitchedTo: its vehicle's actor, away: that vehicle was left
// somewhere by its owner}; a state no one set is "led" (it walks beside its PC)
export function stateOf(flag) {
  const f = flag ?? {};
  return { owner: f.owner ?? null, state: STATES.includes(f.state) ? f.state : "led", place: String(f.place ?? ""),
    carer: String(f.carer ?? "owner") || "owner", item: f.item ?? null, space: f.space === "sandbox" ? "sandbox" : "campaign",
    neglect: Math.max(0, Number(f.neglect) || 0), made: Number(f.made) || 0, ...(f.lastAt ? { lastAt: String(f.lastAt) } : {}),
    ...(f.auto ? { auto: true } : {}), ...(f.dead ? { dead: true } : {}), ...(f.spell ? { spell: String(f.spell) } : {}),   // a spell's (#176)
    ...(f.state === "hitched" ? { hitchedTo: f.hitchedTo ?? null, away: !!f.away } : {}) };
}
// What the player's panel shows for their PC: riding -> Dismount; each animal beside them -> Mount <name> (only one at a
// time is the PC's linked mount: Mount on another switches it); each led one -> Leave <name>; each left one -> Lead <name>
// (it comes to its PC on this map); each one -> Care. animals: [{id, name, state, beside, place, here (a token on this
// map)}]; outdoors: the map takes a mount.
export function buttons({ riding = null, animals = [], outdoors = true } = {}) {
  const out = [];
  if (riding) out.push({ op: "dismount", id: riding.id, label: "Dismount", title: `Get off ${riding.name} onto a free square beside it. In a fight it uses your Move (table rule).` });
  for (const a of animals) {
    if (a.dead) continue;
    if (riding?.id !== a.id) {
      if (!riding && a.beside && outdoors && a.rideable !== false && a.state !== "hitched") out.push({ op: "mount", id: a.id, label: `Mount ${a.name}`, title: `Climb onto ${a.name}. In a fight it uses your Move (table rule).` });
      if (a.state === "left") out.push({ op: "lead", id: a.id, label: `Lead ${a.name}`, title: `${a.name} is ${a.place || "left behind"}: take it along again${outdoors ? " (it comes beside you here)" : " (it comes along on the next map outdoors)"}.` });
      else if (a.state === "led") out.push({ op: "leave", id: a.id, label: `Leave ${a.name}`, title: `Leave ${a.name} at a place you name (stabled, tied up, with someone).` });
    }
    if (!a.spell) out.push({ op: "care", id: a.id, label: `Care: ${a.carerName ?? "owner"}`, title: `Who looks after ${a.name}: you, a hireling, the stable, or nobody.` });
  }
  return out;
}
// the places a "left" animal can be, as the player types them; nothing typed: where the PC is
export const leftPlace = (typed, here) => String(typed ?? "").trim().slice(0, 80).replace(/^(?=(?:the|an?|our|my|his|her|their)\s)/i, "at ") || (here ? `at ${here}` : "left behind");
// where an animal waits when its PC goes indoors: outside the last place it stood on a map
export const outsidePlace = (lastAt) => (String(lastAt ?? "").trim() ? `outside ${String(lastAt).trim()}` : "outside");

// ---------------------------------------------------------------- the lines
export const L = {
  ruleZero: (pc) => `${pc} is a player's character: their player gets on and off with the panel's Mount and Dismount buttons (Rule Zero).`,
  paid: ({ pc, animal, sheet, from, item, quad }) => `${first(pc)}'s ${sheet} is theirs: "${animal}" was made from the ${from} sheet, owned by their player, ` +
    `linked to ${first(pc)}'s sheet (not mounted)${quad ? ", hit locations by the four-legged table" : ""}; its packs are the "${item}" on ${first(pc)}'s sheet. ` +
    `The player can rename it on its sheet and gets on with the panel's Mount button.`,
  noSheet: (pc, name, near) => `${first(pc)} paid for a "${name}" but no owned book has a creature sheet of that name, so no animal was made` +
    `${near.length ? ` (sheets with a like name: ${near.join(", ")})` : ""}. Offer one by a sheet's own name, or make its actor yourself.`,
  mounted: (pc, animal, fight) => `${first(pc)} got on ${animal}${fight ? " (in a fight: that was their Move, table rule)" : ""}.`,
  dismounted: (pc, animal, fight) => `${first(pc)} got off ${animal}${fight ? " (in a fight: that was their Move, table rule)" : ""}.`,
  yourMove: "That was your Move (table rule: getting on or off a mount uses your Move).",
  leftIndoors: (animal, place) => `${animal} waits ${place}: it comes with you again on the next map outdoors, or press Lead.`,
  digestLeft: (pc, animal, place) => `${animal} (${first(pc)}'s) waits ${place}: ${first(pc)} went onto a map indoors or underground, where no mount goes.`,
  left: (pc, animal, place) => `${first(pc)} left ${animal} ${place}.`,
  led: (pc, animal) => `${first(pc)} leads ${animal} again.`,
  carer: (pc, animal, carer) => `${animal} (${first(pc)}'s) is looked after by ${carer === "owner" ? first(pc) : carer === "stable" ? "the stable" : carer === "nobody" ? "nobody" : carer} from now.`,
  sold: (pc, animal) => `${animal} is sold: ${first(pc)}'s link to it is cleared and its sheet went to the Build bin (never deleted).`,
  flight: ({ miles, pairs, d }) => `By air, ${miles} miles in a straight line (the region map's own distance, not the road's). ${pairs.map((p) => `${first(p.pc)} on ${p.animal} (Move ${p.move})`).join("; ")}: ` +
    `${d.mph} miles an hour${pairs.length > 1 ? ", the slowest's Move" : ""}, ${FLY_HOURS} hours a day (Core p. 262), ${d.day} miles a day.`,
  flightPlan: (d, call) => `${d.days === 1 ? `There in ${d.all} hour${d.all === 1 ? "" : "s"}` : `There in ${d.days} days, the last ${d.rest} hour${d.rest === 1 ? "" : "s"}`}. \`pass\` the hours as they are flown. To press on past ${FLY_HOURS} hours in a day: ${call}; each hour more is Fatigued and an Endurance Test, by code. ` +
    "On the way, trouble on the ground is a sight below unless it can fly or shoot that high.",
  flightDay: (d, hours) => `${hours} hour${hours === 1 ? "" : "s"} flown today: ${d.flown} miles${d.left > 0 ? `, ${d.left} still to go` : ", and they are there"}.${d.over ? ` ${d.over} hour${d.over === 1 ? "" : "s"} pushed past ${FLY_HOURS}:` : ""}`,
  flightNot: (names, by) => `${names.join(" and ")} ${names.length === 1 ? "has" : "have"} no flying mount, and a flight is only for those who do. Name who flies ahead: travel {miles, by: "${by}", actors: ["<who flies>"]}; the rest go by road.`,
  given: ({ pc, animal, sheet, from, trained, where, how }) => `${first(pc)}'s ${sheet} is theirs: "${animal}" was made from ${from}, ${trained}, owned by their player${where}. How it came: ${how}.`,
  givenPC: (pc, animal) => `${animal} is yours. Rename it on its sheet if you like. When ${first(pc)} stands beside it on a map outdoors, your panel shows Mount.`,
  givenBack: (pc, animal, token) => `${animal} is no longer ${first(pc)}'s: its sheet is in the Build bin${token ? `, and ${token} stands on its map again as it was` : ""}.`,
  dead: (pc, animal) => `${animal} (${first(pc)}'s) is dead: its sheet is marked dead and ${first(pc)}'s link to it cleared; its packs stay on ${first(pc)}'s sheet.`,
  carryRefused: (pc, animal) => `${animal} moved without ${first(pc)}, who is on it (code never moves a PC: Rule Zero). Only ${first(pc)}'s ` +
    `player moves them; their drag of ${first(pc)} brings ${animal} back under them, or they Dismount.`,
  moveRefused: (pc, animal) => `Code stopped a tool moving ${animal}: ${first(pc)} rides it, and a PC's mount moves only by its player's hand ` +
    `(Rule Zero). Ask the player; to get ${first(pc)} off, their panel's Dismount.`,
  npcMounted: (rider, animal) => `${rider} is on ${animal}: the pair moves as one.`,
  npcDismounted: (rider, animal) => `${rider} got off ${animal}.`,
};

// ---------------------------------------------------------------- a day's care (Up in Arms, "Mounted Combat")
// One Animal Care advance covers a mount's basic needs. When the going is onerous (the DM's care {hard}: a long campaign,
// poor grazing), the carer makes one Animal Care test that day, average or challenging. Each day care is neglected the
// mount makes a Challenging (+0) Endurance Test: Fatigued on the first failure, worse problems after. (The Foundry copy of
// Up in Arms: Endurance here, Perception to notice a fallen rider. Its PDF prints Toughness and Initiative; Dustin keeps the
// Foundry copy, 2026-12-29, #160.)
//   state: the animal's; carer: "owner" | "stable" | "nobody" | a hireling's name; has: the carer has Animal Care;
//   hard: null | "average" | "challenging"; place: where a left one is ("stabled at ..." is the stable's care);
//   auto: left by code outside while its PC is on a map indoors (its owner is close by: as led)
//   -> {kind: "stable"} cared for by the stable | {kind: "ok"} | {kind: "test", difficulty} the carer's test |
//      {kind: "endurance", why} the animal's test
// One in harness is led, wherever its vehicle is; away: that vehicle was left somewhere by its owner, and it with it.
export function careOf({ state = "led", carer = "owner", has = false, hard = null, place = "", auto = false, away = false } = {}) {
  const c = lc(carer) || "owner";
  if (state === "hitched") state = away ? "left" : "led";
  if (c === "stable" || (state === "left" && /^stabled\b/i.test(String(place ?? "").trim()))) return { kind: "stable" };
  if (state === "left" && auto) state = "led";
  if (c === "nobody") return { kind: "endurance", why: "nobody looks after it" };
  if (c === "owner" && state === "left") return { kind: "endurance", why: "it was left and nobody looks after it" };
  if (!has) return { kind: "endurance", why: "its carer has no Animal Care" };
  if (hard === "average" || hard === "challenging") return { kind: "test", difficulty: hard };
  return { kind: "ok" };
}
// The animal's Endurance after a neglected day: neglect is how many such tests it has failed in a row.
//   passed -> {neglect: same, fatigued: false, worse: false}; first failure -> Fatigued; later failures -> worse
export function neglectStep(neglect, passed) {
  const n = Math.max(0, Number(neglect) || 0);
  if (passed) return { neglect: n, fatigued: false, worse: false };
  return { neglect: n + 1, fatigued: n === 0, worse: n > 0 };
}
export const WORSE = "disease, a cast shoe, parasites or running off";

// ---------------------------------------------------------------- riding pace (Enemy in Shadows Companion)
// Each point of Movement is 1 mph at a walk, 1.5 at a trot, 2 at a canter. A walk lasts 12 hours, then an hour's pause
// restores it for TB hours (rests: how many such pauses); a trot lasts TB hours; a canter half TB hours.
export const PACE = { walk: 1, trot: 1.5, canter: 2 };
export function paceLimit(pace, tb, rests = 0) {
  const t = Math.max(0, Number(tb) || 0);
  if (pace === "trot") return t;
  if (pace === "canter") return t / 2;
  return 12 + Math.max(0, Math.floor(Number(rests) || 0)) * t;
}
// -> {mph, limit, over: whole hours pushed past the limit (each starts once the limit is passed), miles}
export function paceHours({ pace = "walk", hours = 0, tb = 0, move = 4, rests = 0 } = {}) {
  const p = PACE[pace] ? pace : "walk", h = Math.max(0, Number(hours) || 0);
  const limit = paceLimit(p, tb, rests), mph = (Number(move) || 0) * PACE[p];
  return { pace: p, mph, limit, over: Math.max(0, Math.ceil(h - limit - 1e-9)), miles: Math.round(mph * h * 10) / 10 };
}
// A journey on flying mounts (#214; Dustin: "its Move, in a straight line"): its Move in miles an hour and 6 hours a day (Core
// p. 262), the slowest setting the pace. miles: the straight way; hours: flown this day, null for the plan alone
// -> {mph, day: miles a day, all: hours in all, days, rest: hours on the last day, flown, left, over: whole hours pushed past 6}
export const FLY_HOURS = 6;
export function flightDays({ miles = 0, move = 0, hours = null } = {}) {
  const m = Math.max(0, Number(miles) || 0), mph = Math.max(0, Number(move) || 0), one = (n) => Math.round(n * 10) / 10;
  if (!(m > 0) || !(mph > 0)) return null;
  const all = m / mph, days = Math.ceil(all / FLY_HOURS - 1e-9), h = hours === null ? 0 : Math.max(0, Number(hours) || 0), flown = Math.min(m, mph * h);
  return { mph, day: mph * FLY_HOURS, all: one(all), days, rest: one(all - (days - 1) * FLY_HOURS), flown: one(flown), left: one(m - flown), over: Math.max(0, Math.ceil(Math.min(h, all) - FLY_HOURS - 1e-9)) };
}
// One hour pushed past the limit: Fatigued and a Challenging (+0) Endurance test; a failure adds Fatigued and a Riding
// Mishap. Fatigued past TB: the animal collapses (Stunned, Prone) and a final Challenging Endurance test, failure its
// death. fatigued: its Fatigued count before the hour; passed: the hour's test; -> {fatigued, mishap, collapse}
export function pushHour({ fatigued = 0, tb = 0, passed = true } = {}) {
  const f = Math.max(0, Number(fatigued) || 0) + 1 + (passed ? 0 : 1);
  return { fatigued: f, mishap: !passed, collapse: f > (Number(tb) || 0) };
}
// a Riding Mishap's result by its heading (Enemy in Shadows): tack and shoe ask the rider for a Difficult (-10) Ride test
// or a fall, its height by the mount's size (fallYards: Up in Arms' Expanded Mounted Combat is on at this table, 3 yards
// from a Large horse); lame and leg are the animal's
export function mishapKind(text) {
  const t = lc(text);
  if (/broken tack/.test(t)) return "tack";
  if (/cast shoe/.test(t)) return "shoe";
  if (/broken leg/.test(t)) return "leg";
  if (/\blame\b/.test(t)) return "lame";
  return null;
}
export const MISHAP_RIDE = { skill: "Ride", difficulty: "difficult" };

// ---------------------------------------------------------------- a journey's riders
// pcs: [{name, move, mount: {name, move} | null}] (a mount ridden or led). -> {all: every PC rides, slowest: {who, move,
// on}, halve: all ride at Move 6 or more (Enemy in Shadows Travel), riders: names}
export function riders(pcs = []) {
  const list = pcs.map((p) => ({ who: first(p.name), move: Number(p.mount ? p.mount.move : p.move) || 0, on: p.mount?.name ?? null }));
  if (!list.length) return { all: false, slowest: null, halve: false, riders: [] };
  const slow = list.reduce((a, b) => (b.move < a.move ? b : a));
  const all = list.every((x) => x.on);
  return { all, slowest: slow, halve: all && slow.move >= 6, riders: list.filter((x) => x.on).map((x) => x.who) };
}
export function ridersLine(r) {
  if (!r?.slowest) return "";
  const s = r.slowest, pace = s.on ? `${s.who}'s ${s.on.replace(/^.*?'s\s+/, "")} at Move ${s.move}` : `${s.who} on foot at Move ${s.move}`;
  if (r.halve) return `everyone rides (${r.riders.join(", ")}), the slowest ${pace}: halved (Move 6 or more)`;
  if (r.all) return `everyone rides, but the slowest is ${pace}: not halved (the book needs Move 6 or more)`;
  return r.riders.length ? `${r.riders.join(", ")} ride${r.riders.length === 1 ? "s" : ""}, but the slowest is ${pace}` : `the slowest is ${pace}`;
}

// ---------------------------------------------------------------- where a mount may go
// A Scene Maker map that is a building's inside, a dungeon or a cave (its flag says indoor or underground) never takes a
// mount; nor a travel map, a journey map or the GM screen (no PC stands there in person).
//   -> "none" (a travel or journey map, the GM screen: nothing happens), "indoor" (the mount waits outside), "outdoor"
export function mapKind(flags = {}, sceneName = "") {
  const sm = flags?.sceneMaker ?? {};
  if (flags?.travel || flags?.gmScreen || sm.journey || /^GM Screen\b/i.test(String(sceneName ?? ""))) return "none";
  return sm.indoor || sm.underground ? "indoor" : "outdoor";
}
export const mapTakesMount = (flags = {}, sceneName = "") => mapKind(flags, sceneName) === "outdoor";
export const mapPlace = (sceneName, flags = {}) => String(flags.sceneMaker?.place ?? sceneName ?? "").trim();

// ================================================================ Build 2: mounted fights
// ---------------------------------------------------------------- a mount's training (its traits)
// traits: the sheet's trait names with what is written in their brackets, e.g. ["Trained (Broken, Mount, War)",
// "Skittish", "Stride"]. -> the words of its Trained trait, lower case
export function trainedOf(traits = []) {
  const out = new Set();
  for (const t of traits) {
    const m = String(t ?? "").match(/^\s*trained\b\s*(?:\(([^)]*)\))?/i);
    if (m) for (const w of String(m[1] ?? "").split(/[,;/]+/)) { const k = norm(w); if (k) out.add(k); }
  }
  return out;
}
export const hasTrait = (traits = [], word) => traits.some((t) => new RegExp(`^\\s*${word}\\b`, "i").test(String(t ?? "")));
export const warTrained = (traits) => trainedOf(traits).has("war");
export const shockCavalry = (traits) => trainedOf(traits).has("shock cavalry");
export const skittish = (traits) => hasTrait(traits, "skittish");
// A mount attacks on its rider's turn as the rider chooses when it is Trained (War) or not Skittish (Core p. 163: a
// mount without Skittish is another combatant; Up in Arms: Trained (War) ignores it); any other only as the GM sees fit
export const attacksForRider = (traits) => warTrained(traits) || !skittish(traits);

// ---------------------------------------------------------------- thrown riders (Up in Arms, "My Province for a Horse!")
// who: whose Condition it is ("rider" | "mount"); status: the Condition gained; skittish: the mount has Skittish.
//   -> {kind: "fall", why} the rider falls, no test | {kind: "test", difficulty, why} the rider's Ride test | null
export function seatCase({ who, status, skittish: shy = false } = {}) {
  const st = lc(status);
  if (["prone", "unconscious", "dead"].includes(st)) return { kind: "fall", why: who === "mount" ? `its mount is ${st === "dead" ? "dead" : st === "prone" ? "Prone" : "Unconscious"}` : `${st === "dead" ? "dead" : st === "prone" ? "Prone" : "Unconscious"} in the saddle` };
  if (who === "rider" && st === "surprised") return { kind: "test", difficulty: "easy", why: "Surprised in the saddle" };
  if (who === "rider" && st === "stunned") return { kind: "test", difficulty: "challenging", why: "Stunned in the saddle" };
  if (who === "mount" && shy && st === "surprised") return { kind: "test", difficulty: "easy", why: "a Skittish mount Surprised" };
  if (who === "mount" && shy && st === "entangled") return { kind: "test", difficulty: "challenging", why: "a Skittish mount Entangled" };
  return null;
}
export const SEAT_STATUSES = ["prone", "unconscious", "dead", "surprised", "stunned", "entangled"];
// the Ride test's result: a failure is the fall; an Astounding Failure also starts Enemy in Shadows' Being Dragged
export const seatResult = (result) => ({ fall: !result?.ok, dragged: astounding(result) });

// ---------------------------------------------------------------- a Broken mount (Up in Arms)
// The rider's Challenging (+0) Ride test to calm it, and the mount's own Cool: a pass takes 1 Broken off, and 1 more for
// each SL. -> the Broken left
export function brokenLeft(broken, result) {
  const b = Math.max(0, Number(broken) || 0);
  if (!result?.ok) return b;
  return Math.max(0, b - 1 - Math.max(0, Math.trunc(Number(result.sl) || 0)));
}
// Where a bolting mount runs: its Run, straight away from the nearest foe, shorter or to one side where the map's
// edge, a wall or someone stands in the way. box: the mount's {x, y, w, h}; foes: [{x, y}] (their middles); squares:
// its Run in squares. -> {x, y, squares, from: index of the nearest foe} | null (nowhere to run, or nobody to run from)
export function boltSpot({ box, foes = [], S, squares = 0, bounds = null, taken = [], walls = [] } = {}) {
  const s = Number(S) || 100, n0 = Math.floor(Number(squares) || 0);
  if (!box || !foes.length || n0 < 1) return null;
  const mid = { x: Number(box.x) + Number(box.w) / 2, y: Number(box.y) + Number(box.h) / 2 };
  let from = 0, best = Infinity;
  foes.forEach((f, i) => { const d = Math.hypot(f.x - mid.x, f.y - mid.y); if (d < best) { best = d; from = i; } });
  const f = foes[from];
  let dx = mid.x - f.x, dy = mid.y - f.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) { dx = 0; dy = -1; } else { dx /= len; dy /= len; }
  for (let n = n0; n >= 1; n--) {
    for (const deg of [0, 30, -30, 60, -60]) {
      const a = deg * Math.PI / 180, ux = dx * Math.cos(a) - dy * Math.sin(a), uy = dx * Math.sin(a) + dy * Math.cos(a);
      const x = Number(box.x) + Math.round(ux * n) * s, y = Number(box.y) + Math.round(uy * n) * s;
      if (x === Number(box.x) && y === Number(box.y)) continue;
      const b = { x, y, w: Number(box.w), h: Number(box.h) }, m = { x: x + b.w / 2, y: y + b.h / 2 };
      if (Math.hypot(m.x - f.x, m.y - f.y) <= best) continue;                       // it must end further from what it flees
      if (bounds && (x < bounds.x || y < bounds.y || x + b.w > bounds.x + bounds.w || y + b.h > bounds.y + bounds.h)) continue;
      if (taken.some((t) => overlaps(b, t))) continue;
      // no wall between where it stands and any part of where it would stand (its middle and its four corners)
      const ends = [m, { x: x + 2, y: y + 2 }, { x: x + b.w - 2, y: y + 2 }, { x: x + 2, y: y + b.h - 2 }, { x: x + b.w - 2, y: y + b.h - 2 }];
      if (ends.some((e) => wallBetween(mid, e, walls))) continue;
      return { x, y, squares: Math.max(Math.abs(Math.round(ux * n)), Math.abs(Math.round(uy * n))), from };
    }
  }
  return null;
}

// ---------------------------------------------------------------- one Advantage pool (Up in Arms)
// A Trained (War) mount and a rider with an advance in Ride share one pool while mounted; a mount without Trained (War)
// holds no Advantage. A misfortune that would lose it all halves the pool instead, rounding down (told to Dustin).
export const pooled = ({ war = false, rideAdvances = 0 } = {}) => !!war && Number(rideAdvances) > 0;
export const poolAfterLoss = (pool) => Math.floor(Math.max(0, Number(pool) || 0) / 2);
// One of the pair's Advantage changed to `value`: what the other should hold. changed: "rider" | "mount"; other: what
// the other holds now. -> null (nothing to write) | the number to write on the other
export function poolMirror({ shared, war, changed, value, other }) {
  const v = Math.max(0, Math.trunc(Number(value) || 0)), o = Math.max(0, Math.trunc(Number(other) || 0));
  if (shared) return v === o ? null : v;
  return null;
}
// a ridden mount without Trained (War) that came to hold Advantage: back to 0
export const mountKeeps = ({ war = false, shared = false, value = 0 } = {}) => (shared || war ? Number(value) || 0 : 0);

// ---------------------------------------------------------------- Shock Cavalry (Up in Arms)
// A charging rider on a Trained (Shock Cavalry) mount may ride through smaller creatures: each one makes a Challenging
// (+0) Dodge Test or takes 4 + the mount's Strength Bonus. path: the mount's top-left corners along its move (start
// first); size: its {w, h}; others: [{id, box, step (its size step)}]; mountStep: the mount's size step.
//   -> the ids whose squares the mount passed over (not one it started or ended on)
export function riddenThrough({ path = [], size, others = [], mountStep = 4, S } = {}) {
  const s = Number(S) || 100, pts = path.map((p) => ({ x: Number(p.x), y: Number(p.y) })).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  if (pts.length < 2) return [];
  const at = (p) => ({ x: p.x, y: p.y, w: Number(size?.w) || s, h: Number(size?.h) || s });
  const start = at(pts[0]), end = at(pts.at(-1)), hit = new Set();
  const small = others.filter((o) => Number(o.step) < Number(mountStep) && !overlaps(start, o.box) && !overlaps(end, o.box));
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (s / 2)));
    for (let k = 0; k <= steps; k++) {
      const box = at({ x: a.x + (b.x - a.x) * k / steps, y: a.y + (b.y - a.y) * k / steps });
      for (const o of small) if (!hit.has(o.id) && overlaps(box, o.box)) hit.add(o.id);
    }
  }
  return small.filter((o) => hit.has(o.id)).map((o) => o.id);
}
export const shockDamage = (sb) => 4 + Math.max(0, Number(sb) || 0);

// ---------------------------------------------------------------- the fight's buttons (the player's panel)
// riding: {id, name, attacks (it attacks as its rider chooses), attacked (it has this turn), broken (its Broken now),
// calmed (the Calm test was asked this turn), fall (in the air: what the fall from here does, in words, #214)}; myTurn:
// it is this PC's turn in a fight
export function fightButtons({ riding = null, myTurn = false } = {}) {
  if (!riding || !myTurn) return [];
  const out = [];
  if (riding.broken > 0) {
    if (!riding.calmed) out.push({ op: "calm", id: riding.id, label: `Calm ${riding.name} (Ride)`, title: `${riding.name} is Broken and will bolt with you. A Challenging (+0) Ride Test: a pass takes 1 Broken off it, and 1 more for each SL.` });
    out.push({ op: "jump", id: riding.id, label: "Jump off", title: `Throw yourself from the saddle: a fall, and you are Prone where you land. ${riding.fall ? `${riding.fall} ${riding.name} flies on without you.` : `${riding.name} runs on without you.`}` });
    return out;
  }
  if (riding.attacks && !riding.attacked) out.push({ op: "attack", id: riding.id, label: `${riding.name}: attack`, title: `${riding.name} attacks your target with its own weapon, as its own Action (target the foe first). Once a turn.` });
  return out;
}

// ---------------------------------------------------------------- Build 2's lines
const yd = (n) => `${n} yard${n === 1 ? "" : "s"}`;
export const F = {
  noLine: (mount, rider) => `${mount} takes no line on the tracker: ${rider} rides it, and it acts on ${rider}'s turn (its attack is ` +
    `${rider}'s to call for a war-trained mount; steering is the rider's Move).`,
  offTracker: (mount, rider) => `${mount} came off the tracker: ${rider} got on it, and a ridden mount acts on its rider's turn.`,
  startPart: (pairs) => (pairs.length ? ` Ridden mounts take no line of their own: ${pairs.map((p) => `${p.mount} acts on ${p.rider}'s turn`).join("; ")}.` : ""),
  attacked: (pc, mount, target) => `${first(pc)}'s player had ${mount} attack ${target}: the mount's own Action this turn (its result follows).`,
  noTarget: "Target the foe first (click it and press T), then press the button again.",
  notYourTurn: (pc) => `It is not ${first(pc)}'s turn.`,
  attackedAlready: (mount) => `${mount} has attacked this turn: one Action a turn.`,
  untrained: (mount) => `${mount} is Skittish and not war-trained: it attacks only as the GM sees fit.`,
  seatOwed: (rider, mount, c) => `${rider} (${c.why}) owes ${c.difficulty === "easy" ? "an Easy (+40)" : "a Challenging (+0)"} Ride Test to stay on ${mount}; a failure is a fall, by code.`,
  seatKept: (rider, mount) => `${rider} stays in the saddle on ${mount}.`,
  seatAway: (rider, mount, c) => `${rider} (${c.why}) should test Ride to stay on ${mount}, but their player is away: rule it when they are back.`,
  seatNoRoll: (rider, mount, c, why) => `${rider} (${c.why}) must test Ride (${c.difficulty}) to stay on ${mount}, and code could not roll it (${why}): roll it yourself; a failure is "> Do: dismount" and a fall.`,
  thrown: ({ rider, mount, why, yards, fell, aside, noticed, dragged, pc }) => `${rider} is thrown from ${mount} (${why}): ` +
    `${fell ? `a fall of ${yd(yards)}, rolled and applied by code` : `write "> Damage: ${rider}, fall of ${yd(yards)}" (code could not roll it)`}, ` +
    `and ${rider} is Prone where ${pc ? "they" : "it"} fell${aside ? `; ${mount} stepped aside` : ""}.` +
    `${noticed === true ? ` ${mount} noticed (Perception passed): what it does now is yours.` : noticed === false ? ` ${mount} did not notice its rider fall (Perception failed): it carries on as it was until something stops it.` : ""}` +
    `${dragged ? " An Astounding Failure: Being Dragged applies (Enemy in Shadows Companion, Driving and Riding): yours to run." : ""}`,
  rallied: (mount, left) => `${mount} tested Cool on its rider's turn and ${left > 0 ? `is still Broken ${left}` : "is Broken no more"}.`,
  rallyFailed: (mount, n) => `${mount} failed its Cool Test: still Broken ${n}.`,
  bolting: (pc, mount, n) => `${mount} is Broken ${n} under ${first(pc)}: their panel offers Calm (a Challenging Ride Test) and Jump off. ` +
    `If it is still Broken when their choice is made or their turn ends, code runs it away with ${first(pc)} on it (one of Dustin's two exceptions to "code never moves a PC"; a runaway or crashing vehicle is the other).`,
  boltPlayer: (mount, fall = "") => `${mount} is Broken and will bolt with you on it. Your panel: Calm it (a Ride Test) or Jump off${fall ? ` (${fall})` : ""}. If you do neither, it ${fall ? "flies off" : "runs"} when your turn ends.`,
  jumpSure: (mount, fall) => `${fall} Press Jump off again to leave ${mount} all the same.`,
  calmOwed: (pc, mount) => `${first(pc)} owes a Challenging (+0) Ride Test to calm ${mount}.`,
  calmed: (rider, mount) => `${rider} calmed ${mount}: it is Broken no more and does not bolt.`,
  calmPart: (rider, mount, left) => `${rider}'s Ride Test left ${mount} Broken ${left}.`,
  calmFailed: (rider, mount) => `${rider} failed to calm ${mount}.`,
  bolted: ({ mount, rider, yards, foe, pc, up = 0 }) => `${mount} bolted ${yd(yards)}${up > 0 ? ` through the air, ${yd(up)} up,` : ""} away from ${foe}${rider ? `, carrying ${rider}${pc ? " (code moved the PC with it, as a bolting mount does)" : ""}` : ", riderless"}. ` +
    `A flight out of a melee is yours to rule (Core p. 165); tell where they are now.`,
  noBolt: (mount, rider, why) => `${mount} is Broken${rider ? ` under ${rider}` : ""} and should bolt, but code found ${why}: tell where it runs, or that it only rears and turns.`,
  jumped: (pc, mount) => `${first(pc)}'s player had ${first(pc)} jump off ${mount}.`,
  poolHalved: (rider, mount, to) => `${rider} and ${mount} share one Advantage pool (Up in Arms): the loss halved it to ${to} instead of emptying it.`,
  shock: (rider, mount, names, dmg) => `${rider} on ${mount} (Trained: Shock Cavalry) rode through ${names.join(", ")}: each makes a Challenging (+0) Dodge Test or takes ${dmg} (4 + the mount's Strength Bonus), by code. ` +
    `It counts only on a charge: if this was no charge, say so and put it right.`,
  shockOwed: (name) => `${name} owes the Dodge Test.`,
  shockHit: (name, dmg, done) => (done ? `${name} failed to Dodge and took the ${dmg}, applied by code.` : `${name} failed to Dodge: write "> Damage: ${name}, ${dmg}".`),
  shockDodged: (name) => `${name} dodged aside.`,
  castOn: (rider, mount, quad) => `${rider} rides ${mount}${quad ? " (four-legged hit table)" : ""}`,
};
