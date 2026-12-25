// Malus Narrator: who is aboard a vehicle and where they sit, the pure half (driven vehicles #131, Build 1; brief
// project-files/briefs/driven-vehicles.md, "One home for people aboard"). No Foundry: aboard.js passes everything in.
// Taken out of sky-engine.js, so a skycraft, a cart and a boat seat people the one way. Campaign-neutral: no scene,
// actor or player name here. Test: tools/test/aboard-engine.test.mjs.

export const BUILD = "aboard #131 B3 2026-12-25 a";
export const ABOARD = "malusAboard";  // a person's TOKEN aboard a vehicle: {craft: the vehicle's token id, dx, dy, at: {x, y, e} of the vehicle as they got on}
export const first = (s) => String(s ?? "").replace(/\s*\(tutorial\)\s*$/i, "").trim().split(/\s+/)[0] || "Someone";
// two boxes {x, y, w, h} share ground (a shared edge is none)
export const overlap = (a, b) => a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;

// ---------------------------------------------------------------- where someone sits
// craft: the vehicle's box {x, y, w, h} in pixels; size: the person's {w, h}; S: a square; taken: the boxes of those aboard.
// The first square of the vehicle nobody aboard stands on, row by row; when every square is taken, a quarter square in
// from the corner for each one more (people aboard one vehicle may share). -> top-left {x, y}
export function seatOn({ craft, size, S = 100, taken = [] } = {}) {
  const w = Math.min(Number(size?.w) || S, craft.w), h = Math.min(Number(size?.h) || S, craft.h);
  for (let y = craft.y; y + h <= craft.y + craft.h + 0.5; y += S) {
    for (let x = craft.x; x + w <= craft.x + craft.w + 0.5; x += S) {
      const box = { x, y, w, h };
      if (!taken.some((t) => overlap(box, t))) return { x, y };
    }
  }
  const k = (taken.length % 4) * (S / 4);
  return { x: craft.x + k, y: craft.y + k };
}
// where a person aboard stands as the vehicle moves: their offset from its corner, kept
export const carriedTo = (craft, f) => ({ x: Number(craft.x) + (Number(f?.dx) || 0), y: Number(craft.y) + (Number(f?.dy) || 0) });

// ---------------------------------------------------------------- the system's passengers list
// WFRP4e 10.1.2 keeps [{id: a world actor's id, count, roleIds}] on the vehicle's sheet. One of that actor on or off.
// -> the new list | null (nothing to change)
export function passengerList(list, actorId, on) {
  if (!actorId || !Array.isArray(list)) return null;
  const next = list.map((p) => ({ id: p.id, count: Number(p.count ?? 1) || 1, roleIds: [...(p.roleIds ?? [])] }));
  const p = next.find((x) => x.id === actorId);
  if (on) { if (p) p.count += 1; else next.push({ id: actorId, count: 1, roleIds: [] }); }
  else if (!p) return null;
  else if (p.count > 1) p.count -= 1;
  else next.splice(next.indexOf(p), 1);
  return next;
}
