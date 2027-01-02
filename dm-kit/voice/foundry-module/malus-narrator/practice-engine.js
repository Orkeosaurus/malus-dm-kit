// Malus Narrator: practice nights, the pure half (practice players, issue #100 Build 1; brief
// project-files/briefs/practice-players.md, section 3). No Foundry: practice.js passes everything in.
// Test: tools/test/practice.test.mjs.

export const BUILD = "practice 2027-01-02 a fight out of an open round counter is seen (#235), a second strike's button is its striker's (#204), the owner's seat (#168), an empty pistol's reload test, what a run leaves open is let go (#204), a stopped second attack is said so (#200)";

// html -> one line of plain text
export function plain(html, n = 500) {
  const t = String(html ?? "").replace(/<(br|\/p|\/div|\/li)[^>]*>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'")
    .replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n) + "..." : t;
}

// What a stand-in's window shows of one chat message, as a line, or null for nothing worth showing.
// m: {speaker, content, whisper: bool (to this login), mine: bool, roll: bool}
export function seenLine(m) {
  const text = plain(m?.content);
  if (!text) return null;
  const who = String(m?.speaker ?? "").trim() || "Someone";
  const tag = m?.mine ? "(you) " : m?.whisper ? "(private to you) " : m?.roll ? "(roll) " : "";
  return `${tag}${who}: ${text}`;
}

// The line typed into Foundry's chat for a text action, as a player would type it.
export function chatLine(action) {
  if (!action) return null;
  if (typeof action.say === "string") return action.say;
  if (typeof action.me === "string") return `/me ${action.me}`;
  if (typeof action.ooc === "string") return `(${action.ooc})`;
  if (typeof action.whisper === "string") return `/w gm ${action.whisper}`;
  if (typeof action.rules === "string") return `/rules ${action.rules}`;
  return null;
}

// Compass directions as unit steps on the map (north is the top)
const R = Math.SQRT1_2;
export const DIRS = {
  north: [0, -1], "north-east": [R, -R], east: [1, 0], "south-east": [R, R],
  south: [0, 1], "south-west": [-R, R], west: [-1, 0], "north-west": [-R, -R],
};

// Where a move of `yards` in `direction` from (x, y) ends, in pixels: gridSize pixels is gridDistance yards.
export function moveBy(x, y, yards, direction, gridSize, gridDistance) {
  const d = DIRS[direction];
  if (!d || !(gridSize > 0) || !(gridDistance > 0)) return null;
  const px = (Number(yards) / gridDistance) * gridSize;
  return { x: Math.round(x + d[0] * px), y: Math.round(y + d[1] * px) };
}

// What a stand-in's move did, read once the token has stopped (#116): `was` where it stood, `got` where it stands now,
// `dest` where it was sent. "moved"; "moved N of M yards, then stopped" when Foundry cut it short; null when it did
// not move at all (the caller says why).
export function moveResult(was, got, dest, gridSize, gridDistance) {
  const at = (a, b) => a.x === b.x && a.y === b.y;
  if (at(got, dest)) return "moved";
  if (at(got, was)) return null;
  const yd = (a, b) => Math.round((Math.hypot(a.x - b.x, a.y - b.y) / gridSize) * gridDistance);
  return `moved ${yd(was, got)} of ${yd(was, dest)} yards, then stopped`;
}

// The square beside a target, on the side the mover comes from: (fx, fy) the mover's top-left, (tx, ty) the target's.
// taken(square) says a square is taken (token stacking, #106): then the free neighbouring square nearest to where
// the mover comes from, or null when all eight are taken.
export function besideOf(fx, fy, tx, ty, gridSize, taken = null) {
  const dx = Math.sign(fx - tx), dy = Math.sign(fy - ty);
  const first = !dx && !dy ? { x: tx + gridSize, y: ty } : { x: tx + dx * gridSize, y: ty + dy * gridSize };
  if (typeof taken !== "function" || !taken(first)) return first;
  const rest = [];
  for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) {
    const c = { x: tx + i * gridSize, y: ty + j * gridSize };
    if ((i || j) && !(c.x === first.x && c.y === first.y)) rest.push(c);
  }
  rest.sort((a, b) => Math.hypot(a.x - fx, a.y - fy) - Math.hypot(b.x - fx, b.y - fy));
  return rest.find((c) => !taken(c)) ?? null;
}

const lc = (s) => String(s ?? "").toLowerCase().replace(/\u2019/g, "'").replace(/\s+/g, " ").trim();

// The button a stand-in means: the label that contains `want` (case aside), else for an empty want the first one
// that starts with "Roll". -1 when none fits.
export function pickButton(labels, want) {
  const ls = (labels ?? []).map(lc);
  const w = lc(want);
  if (!w) return ls.findIndex((l) => l.startsWith("roll"));
  let i = ls.findIndex((l) => l === w);
  if (i < 0) i = ls.findIndex((l) => l.includes(w));
  if (i < 0) i = ls.findIndex((l) => w.split(" ").every((x) => l.includes(x)));
  return i;
}

// The fight button for a defence or a hit choice. No defence ("none", and taking a hit whose defence is still being
// asked for) is the Don't defend button (#138).
const NO_DEFENCE = /^(?:no|none|nothing|no defen[cs]e|(?:don't|do not) defend|take (?:it|the hit))$/;
// A stand-in is told to name the skill it defends with; the buttons name the weapons. Melee or a parry is the weapon with
// the best target, "Defend with Hand Weapon (52)", the first of equals.
const MELEE = /\b(?:melee|parry)\b/i;
function bestWeapon(labels) {
  let best = -1, high = -1;
  (labels ?? []).forEach((l, i) => {
    if (!/^defend with (?!dodge\b|drive\b)/i.test(l)) return;
    const target = Number(/\((\d+)\)\s*$/.exec(l)?.[1] ?? 0);
    if (target > high) { best = i; high = target; }
  });
  return best;
}
export function fightButton(labels, action) {
  const undefended = () => (labels ?? []).findIndex((l) => lc(l) === "don't defend");
  if (action?.defend) {
    if (NO_DEFENCE.test(lc(action.defend))) return undefended();
    const i = pickButton(labels, `defend with ${action.defend}`);
    if (i >= 0) return i;
    return MELEE.test(action.defend) ? bestWeapon(labels) : pickButton(labels, action.defend);
  }
  if (action?.hit === "take") {
    const i = (labels ?? []).findIndex((l) => /take it now/i.test(l));
    return i >= 0 ? i : undefended();
  }
  if (action?.hit === "deflect") return (labels ?? []).findIndex((l) => /^deflect/i.test(l));
  return -1;
}

// A name a stand-in gave, matched to a list of names: exact, then the start, then a word
export function pickName(names, want) {
  const ns = (names ?? []).map(lc), w = lc(want).replace(/^the /, "");
  if (!w) return -1;
  let i = ns.indexOf(w);
  if (i < 0) i = ns.findIndex((n) => n.startsWith(w));
  if (i < 0) i = ns.findIndex((n) => n.includes(w));
  if (i < 0) i = ns.findIndex((n) => w.includes(n));
  return i;
}

// A stand-in's roll from the sheet that means an attack, read as a player's click on a weapon of their sheet (#110
// follow-up; brief project-files/briefs/rule-zero-check-gaps.md): night 2026-12-15_2354's "Melee (Basic) attack on
// Goblin 1 with Hand Weapon" was rolled as a skill named so, which no code fights, and the DM played its Fumble by hand.
// Only on its PC's own turn in a fight and with no attack on it waiting for its defence (a roll then stays the skill,
// which the system takes as the defence). want: the roll's words, read without the foe's own ("the unarmed guard");
// weapons: [{name, ranged, shield, brawling}] (its equipped ones); unarmed: the system has its Unarmed item to roll.
// The weapon the words name wins; else the kind they ask for (a shot: a ranged one; a swing: a melee one; "attack":
// melee first; Brawling or a punch: one of the Brawling group), a shield last. No melee weapon for it in hand: bare
// hands (Core pp. 163, 294), as that night's Lambert, who has no weapon, but not when the words name something else to
// strike with. A shot with nothing to shoot and a grapple (its player's call) are null.
// -> {i: the weapon's index, -1 bare hands, on: the foe's name as said, or ""} or null (roll the skill as ever)
const ATTACK_WORD = /\b(attacks?|strike|swing|stab|slash|bash|shoot|shot|fire|melee|ranged)\b/;
const RANGED_WORD = /\b(shoot|shot|fire|ranged|(?:short|long|elf|cross)?bow|sling|pistol|gun|throw)\b/;
const MELEE_WORD = /\b(melee|strike|swing|stab|slash|bash)\b/;
const BARE_WORD = /\b(brawl|brawling|unarmed|punch|fists?|bare[- ]hand(?:s|ed)?)\b/;
const GRAPPLE_WORD = /\b(grappl(?:e|es|ing)|wrestl(?:e|es|ing))\b/;
const FOE_AT = /\b(?:on|at|against)\s+(?:the\s+)?(.+?)(?=\s+(?:with|using)\b|$)/i;
const FOE_OF = /\b(?:attacks?|strike|stab|slash|bash|hit|punch|shoot)\s+(?:the\s+)?(?!(?:with|using|on|at|roll|test|melee|ranged)\b)(.+?)(?=\s+(?:with|using)\b|$)/i;
export function sheetAttack(want, weapons, { ownTurn = false, defending = false, unarmed = false } = {}) {
  const raw = String(want ?? "").replace(/\s+/g, " ").trim(), ws = weapons ?? [];
  if (!raw || !ownTurn || defending) return null;
  const on = (raw.match(FOE_AT) ?? raw.match(FOE_OF))?.[1].trim() ?? "";
  // ("attack with Melee (Basic) at Goblin" names the Skill, no weapon that is not in hand)
  const w = lc(on ? raw.replace(on, " ") : raw).replace(/\b(?:with|using)\s+(?=(?:melee|ranged)\b)/, ""), bare = BARE_WORD.test(w);
  if (GRAPPLE_WORD.test(w)) return null;
  const named = ws.map((x, i) => [lc(x?.name), i]).filter(([n]) => n && w.includes(n)).sort((a, b) => b[0].length - a[0].length);
  if (named.length) return { i: named[0][1], on };
  let i = -1;
  if (bare) i = ws.findIndex((x) => !!x?.brawling);
  else if (ATTACK_WORD.test(w)) {
    const kind = RANGED_WORD.test(w) ? "ranged" : MELEE_WORD.test(w) ? "melee" : null;
    const order = kind ? [[kind === "ranged", false], [kind === "ranged", true]] : [[false, false], [true, false], [false, true], [true, true]];
    for (const [ranged, shield] of order) {
      i = ws.findIndex((x) => !!x?.ranged === ranged && !!x?.shield === shield);
      if (i >= 0) break;
    }
    if (i < 0 && (kind === "ranged" || /\b(?:with|using)\b/.test(w))) return null;
  } else return null;
  return i < 0 && !unarmed ? null : { i, on };
}
// ... and why it was none, when they meant one with a weapon they do not hold: two whole Turns went on "Could not find skill" (#223)
export const noSuchWeapon = (want, weapons) => (!ATTACK_WORD.test(lc(want)) && !RANGED_WORD.test(lc(want)) ? null
  : `you hold nothing for "${want}" (in hand: ${(weapons ?? []).map((x) => x?.name).filter(Boolean).join(", ") || "nothing"}). Bare hands always work: roll "Unarmed at <foe>"`);

// The context-menu entry a spend means (WFRP4e's own entries on a test result)
export const SPEND = {
  reroll: /fortune.*reroll|reroll.*fortune/i,
  sl: /fortune.*(\+1 ?sl|add.*sl)|(\+1 ?sl|add.*sl).*fortune/i,
  "dark deal": /dark deal/i,
};

// Does this encounter become a fight, or stop being one? seen: combat id -> was it a fight; fight: is it one now (no round counter).
// A "> Combat: start" on an open round counter makes the counter's own encounter the fight, and nothing is made or deleted: the
// fifth practice night saw no fight there and checked nothing of it (#235). -> "on" | "off" | null
export function aFight(seen, c, fight) {
  const was = !!seen.get(c.id);
  seen.set(c.id, !!fight);
  return was === !!fight ? null : fight ? "on" : "off";
}
