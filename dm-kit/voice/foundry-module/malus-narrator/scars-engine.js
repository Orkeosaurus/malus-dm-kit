// Malus Narrator: scars that show (issue #181; brief project-files/briefs/scars-that-show.md): the pure half, tested in
// tools/test/scars-engine.test.mjs. Foundry's half is scars.js.
//
// A SCAR is a lost part that can be seen (an eye, ear, nose, arm, hand or leg cut off), or a mutation of the body its
// player has said is out in the open. It is read off the sheet's own items, never decided here.
// A LOOK is one pair of pictures (portrait and token) with the scars it shows. Look 0 is the character as they were
// before the first change, with the picture of any token that had one of its own.
// What stands on the character (flag world.malusScars): {v, scars: [{id, what, part, side, name, cause, at, told (the side
// was said by hand)}],
// looks: [{img, token, tokens, scars: [ids], at, off}], worn: which look}. Only arrays and plain values, so one update
// writes it whole. A scar no worn look shows is OWED: nothing on the token changes until its picture is there.
// No art and no book text here. Campaign-neutral.
import { injuryKind } from "./sick-engine.js";

export const FLAG = "malusScars";        // on the character
export const SHOWS = "mutationShows";    // on a mutation's item: true (it shows), false (hidden), not there (not said yet)
const V = 1;
const CRIT_MS = 60000;                   // the Critical Wound that brought an injury is made in the same breath
const PARTS = ["eye", "ear", "nose", "hand", "arm", "leg"];
const lc = (s) => String(s ?? "").trim().toLowerCase();
const firstName = (n) => String(n ?? "").trim().split(/\s+/)[0];
const list = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

// ---------- what owes a scar ----------
// The injuries table names a finger's part "Hand", so the part is read from the injury's own name.
const partOf = (name) => PARTS.find((p) => new RegExp(`\\b${p}s?\\b`).test(lc(name))) ?? null;
// The system keeps where a hit landed as "lArm" or "rEye", or only "head": then the words may still say a side.
function sideOf(item) {
  const key = String(item.key ?? "").match(/^([lr])[A-Z]/)?.[1];
  const side = key ? { l: "left", r: "right" }[key] : `${item.where ?? ""} ${item.name ?? ""}`.match(/\b(left|right)\b/i)?.[1];
  return side ? side.toLowerCase() : null;
}
// items: [{id, name, type, key, where (the hit location), made (ms), mutation ("physical" | "mental"), shows}]
export function scarsOf(items = []) {
  const crits = items.filter((i) => i.type === "critical" && i.made);
  const out = [];
  for (const i of items) {
    if (i.type === "injury" && injuryKind(i.name).kind === "amputation") {
      const part = partOf(i.name);
      if (!part) continue;
      const crit = crits.filter((c) => i.made && Math.abs(i.made - c.made) <= CRIT_MS).sort((a, b) => b.made - a.made)[0];
      out.push({ id: i.id, what: "lost", part, side: part === "nose" ? null : sideOf(i), name: i.name, cause: crit?.name ?? "" });
    } else if (i.mutation === "physical" && i.shows === true) {
      out.push({ id: i.id, what: "shows", part: null, side: null, name: i.name, cause: "mutation" });
    }
  }
  return out;
}
const needsSide = (s) => s.what === "lost" && s.part !== "nose" && !s.side;
const sidedPart = (s) => `${s.side ? `${s.side} ` : ""}${s.part ?? s.name}`;          // "left eye", "nose", "Fur"
export const scarWords = (s) => `${sidedPart(s)}${needsSide(s) ? " (which one is not on the sheet)" : ""}`;

// ---------- what stands on the character ----------
export const look = (st) => st?.looks?.[st.worn] ?? null;
const same = (a, b) => a.what === b.what && a.part === b.part && a.name === b.name && (!a.side || !b.side || a.side === b.side);
// the kept look that fits these scars: every scar on it is still on the sheet, and it shows the most of them (the newest
// of equals). Look 0 shows none, so it always fits.
function fitting(looks, ids) {
  let best = 0;
  looks.forEach((l, n) => { if (n && !l.off && l.scars.every((id) => ids.has(id)) && l.scars.length >= looks[best].scars.length) best = n; });
  return best;
}
// The record after the sheet changed: its scars now, and the look that fits them. null: nothing to keep.
export function settle(st, present, { t = 0 } = {}) {
  if (!st && !present.length) return null;
  const old = st?.scars ?? [], ids = new Set(present.map((s) => s.id));
  // the same wound under a new id (a sheet copied to another gives its items new ones) is the same scar
  const free = old.filter((s) => !ids.has(s.id)), renamed = new Map();
  const scars = present.map((p) => {
    let was = old.find((s) => s.id === p.id);
    if (!was) {
      const n = free.findIndex((s) => same(s, p));
      if (n >= 0) { [was] = free.splice(n, 1); renamed.set(was.id, p.id); }
    }
    return { ...p, side: p.side ?? was?.side ?? null, cause: was?.cause || p.cause, at: was?.at ?? t, ...(was?.told && !p.side ? { told: true } : {}) };
  });
  const looks = (st?.looks ?? []).map((l) => ({ ...l, scars: l.scars.map((id) => renamed.get(id) ?? id) }));
  return { v: V, scars, looks, worn: looks.length ? fitting(looks, ids) : 0 };
}
export function owed(st) {
  const shown = new Set(look(st)?.scars ?? []);
  return (st?.scars ?? []).filter((s) => !shown.has(s.id));
}
// New pictures put on: they show every scar there is. now: {img, token, tokens} as worn before the first change.
export function wear(st, { img, token, now = null, t = 0 }) {
  const from = st ?? { v: V, scars: [], looks: [], worn: 0 };
  let looks = from.looks.map((l) => ({ ...l }));
  // look 0 is what they wear until the first change, so a portrait changed by hand since is the one to keep
  if (now && from.worn === 0) looks = [{ img: now.img, token: now.token, tokens: now.tokens ?? [], scars: [], at: t }, ...looks.slice(1)];
  const fresh = { img, token, tokens: [], scars: from.scars.map((s) => s.id), at: t };
  const again = looks.findIndex((l, n) => n && l.img === img && l.token === token);
  if (again > 0) looks[again] = fresh; else looks.push(fresh);
  return { ...from, looks, worn: again > 0 ? again : looks.length - 1 };
}
// The worn picture taken off by hand: it stays kept but is not put on by itself again. null: the first one is worn.
export function takeOff(st) {
  if (!st || !st.worn) return null;
  const looks = st.looks.map((l, n) => (n === st.worn ? { ...l, off: true } : l));
  return { ...st, looks, worn: fitting(looks, new Set(st.scars.map((s) => s.id))) };
}
// Which side a part was lost on, said by hand when the sheet does not say; said again, it is put right. Two of one part
// are one of each. null: more than one part waits for a side, and part does not say which is meant.
export function setSide(st, side, part = null) {
  const can = st.scars.filter((s) => (needsSide(s) || s.told) && (!part || s.part === part)), unsaid = can.filter(needsSide);
  const mine = unsaid.length ? unsaid : can;
  if (new Set(mine.map((s) => s.part)).size > 1) return null;
  const sides = side === "left" ? ["left", "right"] : ["right", "left"];
  return { ...st, scars: st.scars.map((s) => (mine.includes(s) ? { ...s, side: sides[mine.indexOf(s) % 2], told: true } : s)) };
}
export const tokenPicture = (st, tokenId) => look(st)?.tokens?.find((x) => x.id === tokenId)?.img ?? look(st)?.token ?? null;
// every token picture this record knows
export const pictures = (st) => new Set((st?.looks ?? []).flatMap((l) => [l.token, ...(l.tokens ?? []).map((x) => x.img)]).filter(Boolean));

// ---------- the words ----------
export function stripText(st) {
  const o = owed(st), lost = o.filter((s) => s.what === "lost"), shows = o.filter((s) => s.what === "shows");
  if (!o.length) return null;
  return [lost.length ? `Lost: ${lost.map(sidedPart).join(", ")}.` : "", shows.length ? `Shows: ${shows.map(sidedPart).join(", ")}.` : "", "Your picture changes once the new one is drawn."].filter(Boolean).join(" ");
}
export function dmShows(name, mutation, on) {
  const tag = "[Mutation, from the DM Helper.]";
  return on
    ? `${tag} ${name}'s player lets ${mutation} show: anyone who looks can see it. The portrait and token are the old ones until new ones are drawn: describe what people see, not the picture.`
    : `${tag} ${name}'s player hides ${mutation}: nobody in the story knows of it until they find out, the other characters too. Never bring it up in front of them.`;
}

// Left and right are the character's own, and a picture model takes them as the viewer's: both are said.
const where = (side) => `${side} (the character's own ${side}: on the ${side === "left" ? "right" : "left"}-hand side of the picture when they face us)`;
const GONE = {
  eye: (s, b) => `the eye on the ${s} is gone. ${b ? "The lid is closed and smooth over the empty socket, with no scar" : "The lid is closed and sunken over the empty socket, with a healed scar across it"}`,
  ear: (s, b) => `the ear on the ${s} is gone. ${b ? "The skin has closed smooth over the place, with no scar" : "A ragged healed stump is left"}, and the hair does not hide it`,
  nose: (s, b) => `the nose is gone. ${b ? "Two flat openings are left in smooth skin, with no scar" : "Two flat openings are left in healed, scarred skin"}`,
  hand: (s, b) => `the hand on the ${s} is gone at the wrist, ${b ? "the end healed smooth, with no scar" : "a healed stump"}. That arm holds nothing: what it held is put away at the belt or back, or left out`,
  arm: (s, b) => `the arm on the ${s} is gone, ${b ? "the end healed smooth, with no scar" : "a healed stump"}, the empty sleeve pinned up. That side holds nothing: what it held is put away at the belt or back, or left out`,
  leg: (s, b) => `the leg on the ${s} is gone${b ? ", healed smooth, with no scar" : ", the trouser leg tied off"}, and they stand on the other one, leaning on a plain stick. If the picture ends above the knee, change nothing in it`,
};
function changeWords(s, facts) {
  if (s.what === "shows") return `a mutation shows, "${s.name}"${facts.looks?.[s.id] ? ` (${facts.looks[s.id]})` : ""}. It is part of the body, grown from it, not a costume`;
  return `the ${sidedPart(s)} is lost: ${GONE[s.part](where(s.side), !!facts.beauty)}`;
}
// a hand lost on an arm that is lost too is no change of its own
const drawn = (scars) => scars.filter((s) => s.part !== "hand" || !scars.some((a) => a.part === "arm" && a.side === s.side));
// facts: {name, species, career, gender, age, hair, eyes, marks, gear: [names], beauty (Inhuman Beauty: Core p. 184, does
// not scar), img, token, looks: {mutation's id: its own words}}; aid: an eye patch, a false eye, a hook (Core p. 308)
export function promptText(facts, st, { aid = "" } = {}) {
  const all = st?.scars ?? [], worn = new Set(look(st)?.scars ?? []), first = firstName(facts.name);
  const unsure = all.filter(needsSide);
  if (unsure.length) return `ASK FIRST: which ${list([...new Set(unsure.map((s) => s.part))])} did ${first} lose, the left or the right? The sheet does not say. Ask ${first}'s player, then make this prompt again with the side.`;
  const fresh = drawn(all).filter((s) => !worn.has(s.id)), kept = drawn(all).filter((s) => worn.has(s.id));
  const changes = [...fresh.map((s) => changeWords(s, facts)), ...(String(aid).trim() ? [`add ${String(aid).trim()}`] : [])];
  if (!changes.length) return `Nothing is owed for ${facts.name}: the picture shows every scar on the sheet.`;
  const who = [[facts.species, facts.career].filter(Boolean).join(", "), facts.gender, facts.age && `age ${facts.age}`, facts.hair && `${facts.hair} hair`, facts.eyes && `${facts.eyes} eyes`, facts.marks].filter(Boolean).join(", ");
  const lines = [
    `Change only this: ${changes.join(". Also: ")}.`,
    ...(kept.length ? [`Already in the picture, leave it so: ${kept.map((s) => (s.what === "shows" ? s.name : `the lost ${sidedPart(s)}`)).join(", ")}.`] : []),
    "Everything else stays as it is in the picture I gave you: the same face and age, the same expression, clothes, gear, pose, framing, background, size and shape.",
    `So you know who it is: ${who}.${facts.gear?.length ? ` Carried or worn: ${facts.gear.join(", ")}.` : ""}`,
    "Keep the style exactly: a simple medieval woodcut, thick black lines on cream parchment, flat and hand-cut. No new colours, no shading, no gore, no fresh blood, no lettering and no frame that is not there already.",
  ];
  const block = (head, file, opening, more = []) => [`${head}: give ChatGPT the picture ${file || "on the sheet"} with this text.`, "", opening, ...lines, ...more].join("\n");
  return [
    block("1. PORTRAIT", facts.img, "Here is a character portrait. Make the same portrait again with one change."),
    block("2. TOKEN", facts.token, "Here is the same character's round map token. Make the same token again with one change, to match the new portrait.",
      ["It is seen very small, so the change must read at a glance: bold lines, no fine detail. Keep the edge and anything see-through around it as they are."]),
  ].join("\n\n");
}
