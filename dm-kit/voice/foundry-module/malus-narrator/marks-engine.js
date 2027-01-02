// What a fight leaves on a map, and how it ages (battlefields that remember, issue #189; brief
// project-files/briefs/places-that-age.md, Build 2). Pure: no Foundry here. marks.js is the Foundry half.
// A mark: {id, kind: "body" | "blood" | "scorch" | "door", x, y (px, its middle), t (world seconds when it was laid), stage,
//   tile (its Tile's id | null), and for a body: token (the dead token's id while it still lies there), name, body: "flesh" |
//   "bones", beast, size (squares across), img (the token's picture); for a scorch: r (yards)}.
// These are looks and a table choice: no owned book gives a rate of decay. Every number is in STAGES, his to change.
import { rungOfDays, LADDER, YEAR } from "./ages.js";

export const BUILD = "marks 2027-01-02 #189 r5, no splat over old bones #212";   // change it with every push: the PC test reloads a login that runs another
export const CAP = 30;                             // marks a map, the brief's number
export const SMALL = ["blood", "scorch"];          // the oldest of these go first when a map is full

// ---------------------------------------------------------------- where the place is
// "peopled": a town, or a house with people: somebody cleans up. "roof": nobody there, but no rain either (a cave, a
// cellar, an empty hall). "wild": under the sky with nobody to care.
const PEOPLED = ["town", "city", "street", "lane", "alley", "market", "village", "inn", "tavern", "taproom", "house", "home", "shop", "docks", "warehouse", "storehouse", "office",
  "stables", "courtyard", "garden", "temple", "chapel", "shrine", "castle", "keep", "farm", "cottage", "ship", "deck", "boat", "barge", "bedrooms", "cabin", "zoo"];
const NOBODY = ["abandoned", "ruin", "ruins", "ruined", "lair", "den", "cave", "crypt", "tomb", "wilderness", "forest", "woods", "wreck", "haunted", "undead", "ambush", "roadside"];
const MADE_PEOPLED = ["village", "farm"];          // Scene Maker's `make` kinds where people live, unless it was made abandoned
const lc = (s) => String(s ?? "").trim().toLowerCase();

// facts: {tags: [the catalogue's], indoor, underground, make: {kind, state, now}, town, peopled?}; said: the DM's word, which wins
export function settingOf({ tags = [], indoor = false, underground = false, make = null, town = false, peopled = null } = {}, said = null) {
  if (said === "peopled" || said === "wild" || said === "roof") return said;
  const roof = indoor || underground ? "roof" : "wild", t = (tags ?? []).map(lc);
  if (typeof peopled === "boolean") return peopled ? "peopled" : roof;     // read once already, by the Scene Maker's `open`
  if (make) return MADE_PEOPLED.includes(lc(make.kind)) && lc(make.state) !== "abandoned" ? "peopled" : roof;
  if (t.some((x) => NOBODY.includes(x))) return roof;
  return town || t.some((x) => PEOPLED.includes(x)) ? "peopled" : roof;
}

// ---------------------------------------------------------------- the stages
// kind -> setting -> [[from this many days, the look | null (gone)]], the youngest first.
// The brief: a town has cleaned up within a day, a stain for a week; in the wild animals after some days, bones after
// three weeks, little after a year.
const BODY_WILD = [[0, "fresh"], [1, "torn"], [21, "bones"], [YEAR, "little"], [10 * YEAR, null]];
export const STAGES = {
  body: { wild: BODY_WILD, roof: BODY_WILD, peopled: [[0, "fresh"], [1, null]] },
  blood: { wild: [[0, "wet"], [1, "dried"], [7, null]], roof: [[0, "wet"], [1, "dried"], [7, "stain"], [YEAR, null]], peopled: [[0, "wet"], [1, "stain"], [7, null]] },
  scorch: { wild: [[0, "black"], [21, "faded"], [YEAR, null]], roof: [[0, "black"], [YEAR, "faded"], [10 * YEAR, null]], peopled: [[0, "black"], [1, "faded"], [7, null]] },
  door: { wild: [[0, "splinters"], [10 * YEAR, null]], roof: [[0, "splinters"], [10 * YEAR, null]], peopled: [[0, "splinters"], [1, null]] },
};
// a mark never grows younger: the DM's `clean`, or a place that changed hands, only moves it on
const ORDER = { body: ["fresh", "torn", "bones", "little"], blood: ["wet", "dried", "stain"], scorch: ["black", "faded"], door: ["splinters"] };
export const KINDS = Object.keys(ORDER);
export const firstStage = (kind) => ORDER[kind]?.[0] ?? null;

const byTime = (kind, setting, days) => {
  const rows = STAGES[kind]?.[setting] ?? STAGES[kind]?.wild ?? [];
  let look = rows[0]?.[1] ?? null;
  for (const [from, l] of rows) if (days >= from) look = l;
  return look;
};
// the look a mark has after this many days, given the look it has now | null: it is gone
export function stageOf(mark, setting, days) {
  let to = byTime(mark.kind, setting, Math.max(0, Number(days) || 0));
  if (to === null) return null;
  if (mark.kind === "body" && mark.body === "bones" && to === "torn") to = "bones";   // a skeleton put down is bones from the start
  const order = ORDER[mark.kind] ?? [], was = order.indexOf(mark.stage);
  return order.indexOf(to) < was ? mark.stage : to;
}
// what Reanimate may raise of a body at this stage (summon.js's `bodies` list) | null
export const raisedAs = (mark) => (mark.kind !== "body" ? null : mark.stage === "torn" ? "flesh" : mark.stage === "bones" ? "bones" : null);

// One pass of time. -> {marks: what still lies there (new objects, their stage set), changed: [{mark, from}], gone: [the old marks]}
export function age(marks, { now, day = 86400, setting = "wild" } = {}) {
  const out = { marks: [], changed: [], gone: [] };
  for (const m of marks ?? []) {
    const to = stageOf(m, setting, (Number(now) - Number(m.t)) / day);
    if (to === null) { out.gone.push(m); continue; }
    const next = to === m.stage ? m : { ...m, stage: to };
    out.marks.push(next);
    if (next !== m) out.changed.push({ mark: next, from: m.stage });
  }
  return out;
}

// ---------------------------------------------------------------- room on the map
// over the cap, the oldest small ones go first, then the oldest of the rest -> {keep, drop}
export function trim(marks, cap = CAP) {
  const list = [...(marks ?? [])], drop = [];
  const oldest = (some) => some.reduce((a, b) => (Number(b.t) < Number(a.t) ? b : a));
  while (list.length > cap) {
    const small = list.filter((m) => SMALL.includes(m.kind)), go = oldest(small.length ? small : list);
    list.splice(list.indexOf(go), 1);
    drop.push(go);
  }
  return { keep: list, drop };
}
// a mark of this kind already lying within `px` of the point | null (two Criticals on one square are one pool)
export const near = (marks, kind, p, px) => (marks ?? []).find((m) => m.kind === kind && Math.hypot(m.x - p.x, m.y - p.y) <= px) ?? null;

// ---------------------------------------------------------------- the looks
// src: the pictures to try, the first that is there; "token" is the dead one's own picture. Foundry's own icons and the
// installed packs (the art rule); w, h: squares (a body's are times its token's size); tint, alpha as a Tile takes them.
const FA = "assets/fa-free";
const BONES = `${FA}/Horror/!Wilderness/Decor/Bones/Humanoid_Skeletons`;
const WOOD = `${FA}/!Core_Settlements/Structures/Rubble/Rubble_Pieces/Wood`;
// blood and scorch are drawn by code (art/ in this module, white, the Tile's tint colours them): the packs have neither, and
// Foundry's own icons read as a cartoon star on the map (the PC test's look, 1-1). The icon stays as the second to try.
const OURS = "modules/malus-narrator/art";
export const LOOKS = {
  body: {
    // a lying body drawn by code (art/body.svg): the dead one's own token picture, darkened, read as a standing token switched
    // off (the PC test's look, 1-1). A beast has no such picture yet and keeps its own, darkened.
    torn: { src: [`${OURS}/body.svg`, "icons/svg/skull.svg"], w: 0.6, h: 1.2, tint: null, alpha: 1 },
    beastTorn: { src: ["token", "icons/svg/skull.svg"], w: 0.9, h: 0.9, tint: "#5a4a42", alpha: 0.9 },
    bones: { src: [`${BONES}/Skeleton_Humanoid_Yellowed_Arranged_A1_1x2.webp`, `${BONES}/Skeleton_Humanoid_Yellowed_Arranged_A5_1x2.webp`, "icons/svg/bones.svg"], w: 0.55, h: 1.1, tint: null, alpha: 1 },
    beastBones: { src: [`${BONES}/Bones_Yellowed_Arranged_A1_2x2.webp`, `${BONES}/Bones_Yellowed_Arranged_A4_2x2.webp`, "icons/svg/bones.svg"], w: 0.9, h: 0.9, tint: null, alpha: 1 },
    little: { src: [`${BONES}/Bones_White_Arranged_A2_2x2.webp`, `${BONES}/Bones_White_Arranged_A6_2x2.webp`, "icons/svg/bones.svg"], w: 0.85, h: 0.85, tint: null, alpha: 0.9 },
  },
  blood: {
    wet: { src: [`${OURS}/blood.svg`, "icons/svg/blood.svg"], w: 1.2, h: 1.2, tint: "#7a0a0a", alpha: 0.85 },
    dried: { src: [`${OURS}/blood.svg`, "icons/svg/blood.svg"], w: 1.2, h: 1.2, tint: "#3b1410", alpha: 0.7 },
    stain: { src: [`${OURS}/blood.svg`, "icons/svg/blood.svg"], w: 1.2, h: 1.2, tint: "#2a1512", alpha: 0.35 },
  },
  scorch: {
    black: { src: [`${OURS}/scorch.svg`, "icons/svg/explosion.svg"], w: 1, h: 1, tint: "#0d0b0a", alpha: 0.9 },
    faded: { src: [`${OURS}/scorch.svg`, "icons/svg/explosion.svg"], w: 1, h: 1, tint: "#1c1917", alpha: 0.5 },
  },
  door: {
    splinters: { src: [`${WOOD}/Debris_Wood_Ashen_Plank_Broken_A1_1x2.webp`, `${WOOD}/Debris_Wood_Ashen_Plank_Broken_A10_1x1.webp`], w: 0.5, h: 1, tint: null, alpha: 1 },
  },
};
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
// the same mark always lies the same way
export const spin = (id) => hash(id) % 360;
// a mark's picture at its stage -> {src: [...], w, h (squares), tint, alpha, rotation} | null: nothing is drawn for it
export function lookOf(mark) {
  const key = mark.kind === "body" && mark.beast && mark.stage === "bones" ? "beastBones" : mark.kind === "body" && mark.beast && mark.stage === "torn" ? "beastTorn" : mark.stage;
  const row = LOOKS[mark.kind]?.[key];
  if (!row) return null;
  const size = mark.kind === "body" ? Math.max(1, Number(mark.size) || 1) : mark.kind === "scorch" ? Math.max(1, Number(mark.r) || 1) : 1;   // a scorch: its yards are its squares across (2 yards a square)
  const src = row.src.map((s) => (s === "token" ? mark.img ?? null : s)).filter(Boolean);
  const turn = hash(mark.id) % Math.max(1, row.src.length - 1);
  // the packs' pictures come in a few kinds: which one a mark gets goes by its id; Foundry's own icon stays the last to try
  const pics = src.length > 2 ? [...src.slice(turn, -1), ...src.slice(0, turn), src.at(-1)] : src;
  return { src: pics, w: row.w * size, h: row.h * size, tint: row.tint, alpha: row.alpha, rotation: spin(mark.id) };
}
// every picture the looks can ask for, for the PC step's art check
export const pictures = () => [...new Set(Object.values(LOOKS).flatMap((k) => Object.values(k)).flatMap((r) => r.src).filter((s) => s !== "token"))];

// ---------------------------------------------------------------- the words
const SMALLN = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const n = (k) => SMALLN[k] ?? String(k);
const many = (k, one, more = `${one}s`) => `${n(k)} ${k === 1 ? one : more}`;
const list = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export function agoWords(days) {
  const d = Math.max(0, Number(days) || 0);
  if (d < 1) return "less than a day ago";
  if (d < 14) return `${many(Math.round(d), "day")} ago`;
  if (d < YEAR) return `about ${many(Math.round(d / 7), "week")} ago`;
  return `about ${many(Math.round(d / YEAR), "year")} ago`;
}
const OLD = { fresh: "fresh", days: "days old", weeks: "weeks old", years: "years old", decades: "decades old", centuries: "centuries old", millennia: "ages old" };
export const looksOld = (days) => OLD[rungOfDays(Math.max(0, Number(days) || 0))] ?? OLD[LADDER[0]];

const SAY = {
  "body:fresh": (k, ms) => `${many(k, "body", "bodies")} where ${k === 1 ? "it" : "they"} fell${ms.every((m) => m.name) ? ` (${list(ms.map((m) => m.name))})` : ""}`,
  "body:torn": (k) => `${many(k, "body", "bodies")}, torn by animals`,
  "body:bones": (k) => `the bones of ${n(k)}, picked clean`,
  "body:little": (k) => (k === 1 ? "a few scattered bones" : `a few scattered bones in ${n(k)} places`),
  "blood:wet": (k) => (k === 1 ? "fresh blood in one place" : `fresh blood in ${n(k)} places`),
  "blood:dried": (k) => (k === 1 ? "dried blood in one place" : `dried blood in ${n(k)} places`),
  "blood:stain": (k) => (k === 1 ? "an old bloodstain" : `${n(k)} old bloodstains`),
  "scorch:black": (k) => (k === 1 ? "a scorch mark" : `${n(k)} scorch marks`),
  "scorch:faded": (k) => (k === 1 ? "a faded scorch mark" : `${n(k)} faded scorch marks`),
  "door:splinters": (k) => (k === 1 ? "the splinters of a broken door" : `the splinters of ${n(k)} broken doors`),
};
const WENT = { body: (k) => many(k, "body", "bodies"), blood: () => "the blood", scorch: (k) => (k === 1 ? "the scorch mark" : "the scorch marks"), door: () => "the door's splinters" };
const counts = (ms, key) => { const by = new Map(); for (const m of ms) { const k = key(m); by.set(k, [...(by.get(k) ?? []), m]); } return by; };

// The DM's one line on a return: what lies there and how old it looks. Facts only.
// marks: as they lie now; gone: what this look took away; put: dead tokens code just put away; kept: the DM's `keep` word
export function lineFor(marks, { now, day = 86400, setting = "wild", gone = [], put = 0, kept = null, place = "" } = {}) {
  const here = marks ?? [], all = [...here, ...gone];
  if (!all.length) return "";
  const days = (m) => (Number(now) - Number(m.t)) / day, at = place ? ` on "${place}"` : "";
  const newest = Math.min(...all.map(days)), oldest = Math.max(...all.map(days));
  const parts = [];
  for (const kind of KINDS) for (const stage of ORDER[kind]) {
    const ms = here.filter((m) => m.kind === kind && m.stage === stage);
    if (ms.length) parts.push(SAY[`${kind}:${stage}`](ms.length, ms));
  }
  const went = [...counts(gone, (m) => m.kind)].map(([kind, ms]) => WENT[kind](ms.length));
  const out = [];
  const when = `${agoWords(newest)}${rungOfDays(oldest) !== rungOfDays(newest) ? `, the oldest of it ${agoWords(oldest)}` : ""}`;
  if (parts.length) out.push(`What the fight left${at} (${when}; it looks ${looksOld(newest)}): ${list(parts)}.`);
  else out.push(`Nothing is left${at} of the fight ${when}.`);
  if (went.length) out.push(setting === "peopled" ? `Somebody has cleaned up: ${list(went)} ${gone.length === 1 && gone[0].kind === "body" ? "is" : "are"} gone.` : `Gone since: ${list(went)}.`);
  if (put) out.push(`Code took ${many(put, "dead token")} off the map${here.some((m) => raisedAs(m)) ? " and laid what is left in its place" : ""}; what was still on ${put === 1 ? "it" : "them"} is gone, unless you say it lies there still.`);
  const raise = here.filter((m) => raisedAs(m)).length;
  if (raise) out.push(`A Reanimate can still raise ${raise === 1 ? "it" : `the ${n(raise)}`}${here.some((m) => m.stage === "bones") ? (here.some((m) => m.stage === "torn") ? ", as Zombies or Skeletons" : ", as Skeletons") : ""}.`);
  if (kept) out.push(`You said they stay as they are (${kept}): time does not touch them until marks {op: "age"}.`);
  return out.map(cap).join(" ");
}
// what `marks {op: "list"}` adds: how the place was read
export const settingWords = (setting, said) => `${setting === "peopled" ? "A place with people: it is cleaned up within a day, a stain for a week" : setting === "roof" ? "Nobody lives here and it is out of the weather: bones after three weeks, stains for a year" : "Nobody lives here and it is under the sky: the rain takes the blood in a week, bones after three weeks"}${said ? " (your word)" : ` (read off the map; marks {op: "place", people: true | false} changes it)`}.`;
