// Malus Narrator: driven vehicles in a fight, the pure half (#131, Build 2; brief project-files/briefs/driven-vehicles.md,
// "A driver's fight"). No Foundry: vehicle-wreck.js and the fight engine pass everything in. Campaign-neutral: no scene,
// actor or player name here. Test: tools/test/vehicle-wreck-engine.test.mjs.
//   - a collision's sum, running someone down and running into something big (Sea of Claws' rule read for land, table rule)
//   - the parts of a vehicle a blow may be aimed at, and what a Critical there does (Enemy in Shadows Companion, EiS)
//   - which shots do nothing to the wood (table rule, answer 7), cover aboard (Up in Arms), fire
//   - Out of Control: the Rounds it has, when it goes on, what it strikes
//   - jumping on and off, a frightened team, the panel's buttons and every line said
// Boxes are {x, y, w, h}: top-left corner and size in pixels. A heading is "n", "e", "s" or "w".
import { first, overlap } from "./aboard-engine.js";
import { hasTrait, touching, trainedOf } from "./mount-engine.js";
import { byPeople, headingOf, inWay, turned, wholeOf } from "./vehicle-drive.js";

export const BUILD = "vehicles #131 B3 2026-12-25 k";
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const lc = (s) => String(s ?? "").trim().toLowerCase();
const list = (names) => (names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

// ---------------------------------------------------------------- a collision (Sea of Claws, "Collisions"; table rule, answer 8)
// Toughness Bonus and the tens of its current Wounds
export const ratingOf = ({ tb = 0, wounds = 0 } = {}) => num(tb) + Math.floor(Math.max(0, num(wounds)) / 10);
// what someone run down takes, less their own TB and AP; no SL counts (a ship's collision adds none)
export const ramDamage = ({ rating = 0, move = 0 } = {}) => num(rating) + num(move);
// Two big things meet: each takes the other's rating and the Move of the one that hit. net: the SL by which that one's driver
// drove better than the other's, on both sums alike; worse, it comes off both.
export const bothTake = ({ hitter = 0, struck = 0, move = 0, net = 0 } = {}) => {
  const sum = (rating) => Math.max(0, num(rating) + num(move) + num(net));
  return { hitter: sum(struck), struck: sum(hitter) };
};

// ---------------------------------------------------------------- its parts (EiS, "Attacks on Vehicles")
const PARTS = { harness: "at the harness", wheels: "at the wheels", seats: "at the seats", cargo: "at the cargo" };
const WORDS = [["harness", /^(?:harness|traces|shafts?|team)$/], ["wheels", /^(?:wheels?|axles?)$/], ["seats", /^(?:seats?|seating|passengers?|poles?)$/], ["cargo", /^(?:cargo|goods|load)$/]];
// carried, with no wheels: a chair, a litter. Its seat and the poles under it are one part (EiS)
const carried = (spec) => !!spec && byPeople(spec) && !spec.wheels;
// what there is of them on this one -> [{id, label}]
export function partsOf(spec) {
  const has = !spec ? [] : !byPeople(spec) ? ["harness", "wheels", "seats", "cargo"] : spec.wheels ? ["wheels", "cargo"] : ["seats"];
  return has.map((id) => ({ id, label: id === "seats" && carried(spec) ? "at the seat and its poles" : PARTS[id] }));
}
// the part a word means on this vehicle | null: it has none such. People carry a chair by its shafts: those are its poles
export function partOf(word, spec) {
  const w = lc(word), id = WORDS.find(([, re]) => re.test(w))?.[0] ?? null, has = partsOf(spec).map((p) => p.id);
  if (has.includes(id)) return id;
  return id === "harness" && carried(spec) ? "seats" : null;
}
// What a Critical there does, on top of the blow. -> null (nothing of its own) | {key, ...}
//   loose   the team is cut free and the vehicle rolls on Out of Control      stands  the same, standing still
//   wheels  it goes nowhere until mended; tips: a two-wheeler goes over, and everyone and everything falls out
//   half    half the Damage to someone or something on it, and a chair or a litter drops with a pole broken (harm)
export function critEffect(spec, part, { moving = false } = {}) {
  if (part === "harness") return { key: moving ? "loose" : "stands", team: "off" };
  if (part === "wheels") return { key: "wheels", harm: "broken", tips: spec?.wheels === 2 && !byPeople(spec) };
  if (part === "seats" || part === "cargo") return carried(spec) ? { key: "half", harm: "broken" } : { key: "half" };
  return null;
}
export const halfOf = (damage) => Math.max(1, Math.floor(num(damage) / 2));

// ---------------------------------------------------------------- shots
// Bullets, arrows and bolts leave the wood of a land vehicle as it was (EiS; table rule, answer 7). group: the weapon's own
// key in WFRP4e; blast: it has one (a bomb, a cannon with grapeshot); fire: what it shot burns
const HARMLESS = new Set(["bow", "crossbow", "blackpowder", "sling"]);
export const harmless = ({ group = "", blast = false, fire = false } = {}) => HARMLESS.has(lc(group)) && !blast && !fire;
// The penalty on a shot at someone sitting on it (Up in Arms, "Artillery and Damage to Structures")
const COVER = { Coach: -10, "Light Wagon": -10, "Medium Wagon": -20, "Heavy Wagon": -20, "Typical Barge": -10, "Large Barge": -10, "Patrol Boat": -20 };
export const coverOf = (spec) => COVER[spec?.name] ?? 0;
// a shot at them that missed by 0 to -2 SL hits the vehicle
export const coverCatches = ({ cover = 0, sl = 0, hit = false } = {}) => num(cover) < 0 && !hit && num(sl) <= 0 && num(sl) >= -2;

// ---------------------------------------------------------------- dice and tests
// Ablaze at a Round's end: 1d10 and 1 more for each level past the first. Its Toughness takes nothing off (Death on the Reik
// Companion says why of a boat: the wood is the fuel)
export const burnOf = ({ die = 0, level = 1 } = {}) => num(die) + Math.max(0, num(level, 1) - 1);
export const STEADY = { skill: "Drive", difficulty: "hard" };           // a Critical, or 0 Wounds, on the move
export const HAND = { skill: "Drive", difficulty: "challenging" };      // to have a runaway in hand again
export const HOLD_ON = { skill: "Athletics", difficulty: "challenging" };   // Broken: the driver keeps their seat
export const JUMP_YARDS = 2;
export const jumpTest = () => ({ skill: "Athletics", difficulty: "average" });   // down on purpose (Core p. 166)
// onto one that is moving: at its own pace, 20 harder from standing still (EiS, "Moving Over")
export const leapTest = ({ matched = false } = {}) => ({ skill: "Athletics", difficulty: matched ? "challenging" : "hard" });

// ---------------------------------------------------------------- a frightened team (Core p. 338, Bestial)
// fire: it was struck by fire; before, after, max: its Wounds. -> "fire" (it is Broken) | "half" (it wants to run) | null
export function frightOf({ traits = [], fire = false, before = null, after = null, max = 0 } = {}) {
  if (!hasTrait(traits, "bestial") || trainedOf(traits).has("broken")) return null;
  if (fire) return "fire";
  const half = num(max) / 2;
  return before !== null && num(before) >= half && num(after) < half && num(after) > 0 ? "half" : null;
}

// ---------------------------------------------------------------- Out of Control (EiS, "Out of Control!")
// On the vehicle's token: {n: Rounds before it strikes something, pace, yards: a Round, combat, last: the Round it last went
// on, driver: the token that had the reins, why}. began: the driver's turn of this Round has begun already
export const looseNow = ({ n = 1, pace = "walk", yards = 0, combat = null, round = 0, driver = null, why = "", began = true } = {}) =>
  ({ n: Math.max(1, num(n, 1)), pace, yards: num(yards), combat, last: began ? num(round) : num(round) - 1, driver, why });
// Does it go on as this turn begins? Once a Round, on its old driver's turn; with that driver out of the fight, as the
// Round begins. turn: whose begins (a token's id); driverIn: the old driver still takes turns
export function looseDue(loose, { combat = null, round = 0, turn = null, driverIn = true } = {}) {
  if (!loose || loose.combat !== combat || !(num(round) > num(loose.last))) return false;
  return driverIn ? turn === loose.driver : true;
}
// after a Round of it. struck: it met something solid. -> {loose: what the token keeps, strikes}
export function looseAfter(loose, { round = 0, struck = false } = {}) {
  const n = num(loose?.n) - 1;
  return { loose: { ...loose, n, last: num(round) }, strikes: struck || n <= 0 };
}
// what striking something does to it, by its pace
export const harmAt = (pace) => (pace === "walk" ? "damaged" : "crashed");

const STEP = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
// How far a vehicle nobody steers gets in a Round: straight on as it faces, a square at a time. It stops at a wall, another
// vehicle, a creature of Large size; it goes over anyone smaller, but does not end on them.
// tokens: [{id, name, box, solid}]. -> {box, yards, hit: what it struck ({kind, id, name}) | null, over: the small ones in its way}
export function straightOn({ box, spec, face, yards = 0, team = 0, hands = 0, S = 100, perSquare = 2, bounds = null, walls = [], tokens = [] }) {
  const [dx, dy] = STEP[face] ?? STEP.n, all = (k) => wholeOf({ box: { ...box, x: box.x + dx * S * k, y: box.y + dy * S * k }, face, team, hands, S });
  const free = walls.filter((w) => !inWay(all(0), { S, walls: [w] })), solid = tokens.filter((t) => t.solid), small = tokens.filter((t) => !t.solid);
  const meets = (k, o) => inWay(all(k), { S, ...o }), most = Math.floor(num(yards) / perSquare + 1e-6);
  let k = 0, hit = null;
  while (k < most && !hit) { hit = meets(k + 1, { bounds, walls: free, tokens: solid }); if (!hit) k++; }
  const over = small.filter((t) => { for (let i = 1; i <= k; i++) if (meets(i, { tokens: [t] })) return true; return false; });
  while (k > 0 && meets(k, { tokens: small })) k--;
  const by = hit?.kind === "token" ? { ...hit, id: solid.find((t) => meets(k + 1, { tokens: [t] }) || all(k).some((b) => touching(b, t.box, S)))?.id ?? null } : hit;
  return { box: { ...box, x: box.x + dx * S * k, y: box.y + dy * S * k }, yards: k * perSquare, hit: by, over };
}

// ---------------------------------------------------------------- running someone down (table rule, answer 8)
// is the target straight in front of the whole length's front edge?
function ahead(whole, face, t) {
  const [dx, dy] = STEP[face], far = (b) => (dx > 0 ? b.x + b.w : dx < 0 ? -b.x : dy > 0 ? b.y + b.h : -b.y);
  const near = dx > 0 ? t.x : dx < 0 ? -(t.x + t.w) : dy > 0 ? t.y : -(t.y + t.h), front = Math.max(...whole.map(far));
  const across = (b) => (dx ? [b.y, b.y + b.h] : [b.x, b.x + b.w]), [a0, a1] = across(whole[0]), [t0, t1] = across(t);
  return Math.abs(near - front) < 2 && t0 < a1 - 1 && t1 > a0 + 1;
}
// The straight way at a target, to where the front of the team (or of the vehicle) touches it.
// -> {path: its corner's points ([]: it stands there already), face, box: where it ends} | null: it is not in its path
export function ramWay({ box, spec, face, target, team = 0, hands = 0, S = 100, snap = true }) {
  const dx = target.x + target.w / 2 - (box.x + box.w / 2), dy = target.y + target.h / 2 - (box.y + box.h / 2);
  const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / S - 1e-6), on = (n) => (snap ? Math.round(n / S) * S : Math.round(n));
  let was = null;
  for (let k = 0; k <= steps; k++) {
    const p = { x: on(box.x + (dx * k) / Math.max(1, steps)), y: on(box.y + (dy * k) / Math.max(1, steps)) };
    const f = k ? headingOf(box, p, face) : face, at = k ? turned({ ...box, ...p }, spec, f, { S, snap }) : { ...box }, whole = wholeOf({ box: at, face: f, team, hands, S });
    if (whole.some((b) => overlap(b, target))) return was?.touches ? was.way : null;
    const way = { path: k ? [p] : [], face: f, box: at };
    if (ahead(whole, f, target)) return way;
    was = { way, touches: k > 0 && whole.some((b) => touching(b, target, S)) };
  }
  return null;
}

// ---------------------------------------------------------------- the panel's buttons (after vehicle-drive.js's own)
// vehicles: [{id, name, aboard, reins: "me" | "other" | null, loose, tried: once this turn already,
//   ram: {id, name} its driver's target in its path, parts: of a vehicle this player targets, aim: the one picked}]
export function buttons(vehicles = []) {
  const out = [], add = (op, v, label, title, more = {}) => out.push({ op, id: v.id, label, title, ...more });
  for (const v of vehicles) {
    if (v.loose && v.aboard) {
      add("vjump", v, "Jump off", `Leap down from ${v.name} while it runs: an Average (+20) Athletics Test, then a fall of ${JUMP_YARDS} yards, less with a good leap.`);
      if (v.reins !== "other" && !v.tried) add("vhand", v, "Get it in hand", `Your Action: a Challenging (+0) Drive Test to bring ${v.name} back under control.`);
    }
    if (v.reins === "me" && v.ram && !v.loose) add("vram", v, `Run down ${v.ram.name}`, `Your Action, made as part of your Move: drive ${v.name} at ${v.ram.name}, your ${v.skill ?? "Drive"} against their Dodge. Something as big as a cart hits back.`, { with: v.ram.id });
    if (v.parts?.length) {
      const at = v.parts.find((p) => p.id === v.aim);
      add("vaim", v, "Aim", `Where on ${v.name} your next attack goes: a part is a called shot at -20.${at ? ` Now: ${at.label}.` : ""}`,
        { options: [{ id: "", name: `just at ${v.name}`, n: 1 }, ...v.parts.map((p) => ({ id: p.id, name: p.label, n: 1 }))], pick: v.aim ?? "" });
    }
  }
  return out;
}

// ---------------------------------------------------------------- the lines (the DM's digest, unless they say otherwise)
const pl = (n, one) => `${n} ${one}${num(n) === 1 ? "" : "s"}`;
const IN_HAND = (v) => `"> Do: in hand ${v}"`, CRASH = (v) => `"> Do: crash ${v}"`;
export const L = {
  noLine: (v) => `${v} takes no line of its own on the tracker: it moves on its driver's turn.`,
  // Out of Control
  loose: ({ v, why, pace, yards, n, driver }) => `${v} is Out of Control (${why}): nobody steers it, slows it or speeds it up. Each Round ${driver ? `on ${driver}'s turn` : "as it begins"} code carries it straight on, ${pl(yards, "yard")} (a ${pace}), everyone aboard with it. It strikes something in ${pl(n, "Round")} at the latest (only you know the number). The players aboard have Jump off and Get it in hand on their panels; anything else they try is their words and your test, then ${IN_HAND(v)}.`,
  looseNoFight: ({ v, why, pace, n }) => `${v} is Out of Control (${why}), at a ${pace}, and no fight is on: the Rounds are yours to count. In ${pl(n, "Round")} it strikes something: then ${CRASH(v)} (${pace === "walk" ? "at a walk it is only Damaged" : "a Crash"}). The players aboard have Jump off and Get it in hand on their panels; anything else they try is your test, then ${IN_HAND(v)}.`,
  stillLoose: ({ v, pace, n }) => `The fight is over and ${v} is still Out of Control, at a ${pace}: its Rounds are yours to count. In ${pl(n, "Round")} it strikes something: then ${CRASH(v)} (${pace === "walk" ? "at a walk it is only Damaged" : "a Crash"}); in hand another way: ${IN_HAND(v)}.`,
  loosePlayer: (v) => `${v} is out of control! Your panel has "Jump off" and, for whoever takes the reins, "Get it in hand" (a Drive Test, your Action).`,
  standsLoose: (v) => `${v} stands where it is, with nothing in harness.`,
  hisTurn: (who, v) => `${who} has a moment with the reins of ${v}, still Out of Control: Get it in hand, or Jump off, on their panel. Nothing by the end of their turn, and it goes on.`,
  hisTurnPlayer: (v) => `${v} is still out of control, and it is your turn: "Get it in hand" (your Action, a Drive Test) or "Jump off". If you do neither, it goes on at the end of your turn.`,
  inHand: (who, v, team = true, calmed = []) => `${who ? `${who} has ${v} in hand again` : `${v} is in hand again`}.${calmed.length ? ` ${list(calmed)} ${calmed.length === 1 ? "is" : "are"} Broken no more.` : ""}${team ? "" : " With nothing in harness it rolls to a stop."}`,
  handFailed: (who, v, sl) => `${who} cannot get ${v} in hand (${sl} SL).`,
  handOwed: (who, v) => `${who} tries to get ${v} in hand: a Challenging (+0) Drive Test, in their player's window.`,
  notLoose: (v) => `${v} is not Out of Control`,
  notYourTurn: (who) => `Getting it in hand is an Action: wait for ${who}'s turn.`,
  triedAlready: (who, v) => `${who} has tried to get ${v} in hand this turn.`,
  goesOn: ({ v, yards, face, over, hit, left }) => `${v} runs on, ${pl(yards, "yard")} ${{ n: "north", e: "east", s: "south", w: "west" }[face]}${hit ? `, and ${hit}` : ""}.${over.length ? ` In its way: ${list(over)}.` : ""}${left ? ` ${pl(left, "Round")} left before it strikes something.` : ""}`,
  strikesWhat: (by) => (by?.kind === "wall" ? "strikes a wall" : by?.kind === "token" ? `runs into ${by.name}` : by?.kind === "edge" ? "comes to the map's edge" : "strikes something in its way (a tree, a ditch, a corner: yours to name)"),
  atEdge: (v) => `${v} is at the map's edge, still Out of Control: whether it goes off the map with everyone aboard, or meets something there (${CRASH(v)}), is yours.`,
  // jumping
  jumpOwed: (who, v) => `${who} jumps off ${v} while it runs: an Average (+20) Athletics Test, in their player's window, then a fall of ${JUMP_YARDS} yards, less with a good leap (Core p. 166).`,
  jumped: (who, v, fell) => `${who} is off ${v}. ${fell}`,
  leapOwed: (who, v, matched) => `${who} leaps for ${v} while it moves: ${matched ? "a Challenging (+0)" : "a Hard (-20)"} Athletics Test${matched ? "" : ", 20 harder from standing still"}, in their player's window (Enemy in Shadows, "Move Over!").`,
  leapLate: (who, v) => `${who} is too late: ${v} has gone by. Nothing more.`,
  leapt: (who, v) => `${who} leaps onto ${v} as it goes.`,
  leapMissed: (who, v, fell) => `${who} misses ${v}. ${fell}`,
  gone: (who, v) => `${who} is no longer on ${v}: nothing more.`,
  // harm
  damaged: (v) => `${v} is Damaged: a walk at most until someone mends it (it is on its sheet).`,
  broken: (v, text) => `${v} is Broken: it goes nowhere until it is mended (it is on its sheet). ${text}`,
  crash: (v, text) => `${v} Crashes: it goes nowhere until it is mended (it is on its sheet). ${text}`,
  thrownOut: (names) => (names.length ? `${list(names)} ${names.length === 1 ? "is" : "are"} set down beside it.` : ""),
  holdOwed: (who, v) => `${who} owes a Challenging (+0) Athletics Test to let go of the reins in time: failed, the team pulls them off ${v} and drags them.`,
  held: (who) => `${who} lets go of the reins in time.`,
  dragged: (who, move, fell) => `${who} is pulled off by the reins. ${fell} They are dragged along: Prone and Entangled, 1 Damage each Turn while the team walks (${move} at a trot or faster). Loose again by a Very Hard (-30) Weapon Skill Test with a sharp weapon in hand, or, once the team stands, an Extended Challenging (+0) Athletics Test of 3 SL (Enemy in Shadows, "Being Dragged").`,
  tips: (v, names) => `${v} loses a wheel, tips over and sheds its load${names.length ? `, and ${list(names)} with it` : ""}: a fall of 1 yard. What was on it lies beside it (still listed on its sheet). It goes nowhere until it is mended.`,
  wheel: (v) => `A wheel of ${v} breaks: it goes nowhere until it is mended.`,
  pole: (v) => `A carrying pole of ${v} breaks: it drops to the ground and goes nowhere until it is mended.`,
  teamOff: (v, names) => `The harness of ${v} is cut through: ${list(names) || "the team"} ${names.length === 1 ? "is" : "are"} loose.`,
  halfNobody: (v) => `The blow smashes a hole in ${v}; there is nobody and nothing on it to take the half Damage.`,
  halfItem: (v, item, n) => `The blow smashes a hole in ${v}, and half its Damage (${n}) goes into ${item} aboard: whether that is spoiled is yours.`,
  halfWho: (who, n, text) => `Half the Damage (${n}) goes on to ${who} aboard. ${text}`,
  // the driver's -20 Drive after a Critical or at 0 Wounds
  steadyOwed: (who, v) => `${who} owes a Hard (-20) Drive Test to keep ${v} on the road (hurt as it moved, Enemy in Shadows): failed, the Vehicle Mishap table is rolled by code.`,
  steadied: (who, v) => `${who} keeps ${v} on the road (the Hard (-20) Drive Test passed).`,
  notSteadied: (who, sl) => `${who} fails the Hard (-20) Drive Test (${sl} SL).`,
  nobodySteers: (v) => `Nobody able has the reins of ${v}, hurt as it moved.`,
  mishap: (roll, name) => `Vehicle Mishap (rolled ${roll}): ${name}.`,
  mishapUnread: (got) => (got ? `Vehicle Mishap (rolled ${got.roll}): ${got.text}. Read it and run it.` : `A Vehicle Mishap is due, and the table could not be rolled: DM Helper, table {name: "Vehicle Mishaps"}.`),
  runLost: (who, v, sl, same = true) => `${who} failed the Drive Test for a Run (${sl} SL): the team drops to a Walk${same ? `, and ${v} goes no further this Round` : ""}.`,
  // the team
  frightFire: (a) => `${a} is struck by fire and Broken (Core p. 338, Bestial).`,
  frightHalf: (a) => `${a} has lost more than half its Wounds and wants only to run (Core p. 338, Bestial).`,
  bolts: (a) => `${a} is Broken and bolts in harness`,
  boltsHurt: (a) => `${a} bolts in harness`,
  joins: (a) => `${a} is loose, and fights on its own: it has a line on the tracker.`,
  burns: (v, n, text) => `${v} burns: ${pl(n, "Damage").replace(/s$/, "")}, nothing taken off (the wood is the fuel). ${text}`,
  // running someone down
  ram: (who, v, t, yards, skill = "Drive") => `${who} drives ${v} at ${t}${yards ? `, ${pl(yards, "yard")}` : ""}: ${skill} against ${t}'s Dodge.`,
  ramLate: (v, t) => `${t} is no longer where ${v} drove at them: nothing more.`,
  testOwed: (who, skill) => `${who}'s ${skill} Test is in their player's window.`,
  dodgeAway: (who, skill, why) => `${who}'s ${skill} Test could not be given (${why}): settle it with them, and a hit goes on with "> Damage:".`,
  ramHit: (v, t, n, text) => `${v} runs ${t} down for ${n} Damage. ${text}`,
  ramMissed: (v, t) => `${v} does not get ${t}.`,
  dodged: (t, v) => `${t} is out of the way of ${v}.`,
  dodgedPC: (t, v) => `${t} jumps clear of ${v}, and their player picks where to.`,
  dodgedPlayer: (v) => `You are clear of ${v}: move your token out of its way, to a free square of your choice.`,
  ramBoth: ({ v, t, vText, tText }) => `${v} and ${t} run into each other. ${tText} ${vText}`,
  ramNet: (n) => (num(n) ? `The driving makes it ${pl(Math.abs(n), "point")} ${n > 0 ? "worse" : "lighter"} for both.` : ""),
  ramNo: {
    loose: (v) => `${v} is Out of Control: nobody drives it at anyone.`, aboard: (t, v) => `${t} is on ${v}.`, turn: (who) => `Running someone down is ${who}'s Action, on their own turn.`,
    twice: (v) => `${v} has run at someone this turn already.`, ahead: (t, v) => `${t} is not in the path of ${v}: drive so that they stand straight ahead of it.`,
    far: (t, yards, left) => `${t} is ${yards} yards away and ${left} are left this Round.`, reins: (v) => `Only whoever has the reins of ${v} runs someone down.`,
    pc: (who, v) => `${v} is driven by ${who}, a player's character: their player runs someone down with their own button (Rule Zero).`,
    driver: (v) => `nobody has the reins of ${v}`,
  },
  aimed: (v, part) => (part ? `Your next attack on ${v} goes ${part}: a called shot at -20.` : `Your next attack on ${v} goes at whatever you can hit.`),
  // shots
  noHarm: (weapon, v) => `${weapon} does no appreciable Damage to ${v} (table rule: bullets, arrows and bolts leave the wood of a land vehicle as it was).`,
  coverCaught: (t, v) => `Missed ${t} by a hair: it strikes ${v}, their cover (Up in Arms).`,
};
