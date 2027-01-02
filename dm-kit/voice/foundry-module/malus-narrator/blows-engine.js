// Routine blows told by code (#88, brief project-files/briefs/blows-by-code.md): the pure parts.
// fight.js settles every attack; here is the rule that says whether its result is routine (code tells it, no model
// turn), the words the fight engine adds when a run of a reply's lines stops or ends, and (Build 2) whether a PC's
// attack rolled from the sheet is kept as the attack on one foe. No Foundry, no bridge:
// tested in tools/test/blows.test.mjs. Campaign-neutral: nothing here knows a campaign, a place, a PC or a player.

export const BEAT_MS = 2000;            // the beat between one told blow of a run and the next line
export const RUN_WAIT_MS = 5 * 60e3;    // a run waits this long for one attack's result (a PC's defence, a held hit)
export const HEAD = "[Fight, from the DM Helper.]";

// Why a settled attack is not routine, or null when it is (decision 2). b, plain values:
//   failed, refused      the engine could not finish, or refused the order
//   hit, unknown         it hit; the weapon has no damage number
//   crit, fumble         a Critical or a Fumble on either roll
//   critWounds, oops     Critical Wounds and Oops! results it brought
//   ward                 a Ward saved it
//   atkWounds, defWounds each fighter's Wounds after it
//   defPC, atkPC         which of them is a PC
//   after, max           the defender's Wounds after it, and their full Wounds
//   conds                a Condition came on or went by it
//   notes                the result carries a note of its own (Deathblow, a stray shot, a group, a reload, a death)
//   atkIn, defIn         each is in the fight on the tracker
export function routineWhy(b) {
  if (!b) return "no facts";
  if (b.failed) return "the engine failed";
  if (b.refused) return "an order code refused";
  if (b.hit && b.unknown) return "no damage number";
  if (b.crit) return "a Critical";
  if (b.fumble) return "a Fumble";
  if (Number(b.critWounds) > 0) return "a Critical Wound";
  if (Number(b.oops) > 0) return "an Oops!";
  if (b.ward) return "a Ward save";
  if (!(Number(b.defWounds) > 0) || !(Number(b.atkWounds) > 0)) return "someone is at 0 Wounds";
  if (b.hit && b.defPC && Number(b.after) * 3 <= Number(b.max)) return "a PC at a third of their Wounds or less";
  if (b.conds) return "a Condition came or went";
  if (Number(b.notes) > 0) return "a note of its own";
  if (!b.atkIn || !b.defIn) return "a fighter is not in the fight on the tracker";
  if (b.atkPC && b.defPC) return "a fight between PCs";
  return null;
}

// Two fighters' Conditions as one key each, so "before" and "after" compare by ===. c: {id: true | level}
export const condKey = (c) => Object.keys(c ?? {}).sort().map((k) => `${k}:${c[k] === true ? 1 : Number(c[k]) || 0}`).join(",");

// The facts the bridge gets with a result line, as data (who, hit or miss, the part, the Wounds, who is next).
export function blowData({ attacker = {}, defender = {}, hit = false, part = "", lost = 0, before = null, after = null, max = null,
  defence = "", ranged = false, weapon = "", round = null, next = null, nextPC = false, free = false, why = null } = {}) {
  const who = (x) => ({ name: String(x.name ?? ""), tokenId: x.tokenId ?? null, pc: !!x.pc });
  return {
    attacker: who(attacker), defender: who(defender), hit: !!hit, part: hit ? String(part ?? "") : "",
    lost: hit ? Math.max(0, Number(lost) || 0) : 0, before: hit ? before : null, after: hit ? after : null, max,
    defence: String(defence ?? ""), ranged: !!ranged, weapon: String(weapon ?? ""), round, next, nextPC: !!nextPC, free: !!free,
    routine: why === null, why: why ?? "",
  };
}

// The lines of a run that were not played, word for word. orders: [{k, line}], i: the one that stopped it.
export const unplayed = (orders, i) => (orders ?? []).slice(Number(i) + 1).map((o) => String(o.line ?? "").trim()).filter(Boolean);

// What a line that stops a run adds for the holder: the lines dropped, to be written again. halted: the table asked to stop
// meanwhile, so they wait for its word.
export function stopNote(orders, i, halted = false) {
  const left = unplayed(orders, i);
  if (!left.length) return "";
  if (halted) return ` The table asked to stop, so these lines of yours were not played and are dropped (nothing of them happened; write them again only when play goes on): ${left.join(" | ")}`;
  return ` The run stopped here. These lines of it were not played and are dropped (write the rest again): ${left.join(" | ")}`;
}

// A run's wait for one attack ran out (a PC's defence not made in time).
export const waitedLine = (line, minutes) => `${HEAD} "${String(line).trim()}" has no result after ${minutes} minutes (a defence not rolled yet, or a hit still held): it is still open, and its result comes when it is settled. Never send it again. If the story stops it before its target defends, the same line with ", called off" ends it.`;

// The holder's turn after blows code told, when a foe is to act: who, and whether code moved the tracker.
// told: false when the DM's own "> Combat:" line reached that foe and no blow was told (#138).
// acted: that foe has had its Action: it made the last blow told and its "> Combat: next" was not written, or it struck
// before the tracker came to it (#138).
// note: what the run's own lines came to (a walk that ended at the Run). alone: what aloneFight() says of it (#226).
export function wakeLine({ told = true, moved = false, round = null, turn = "", acted = false, note = "", alone = null } = {}) {
  return `${HEAD}${told ? ` Code told the blows since your last turn (the block above has each)${moved ? " and moved the tracker on" : ""}.` : ""}`
    // one Blast was told in two replies running, the second to a line that only named the next turn (#203)
    + `${round ? ` Round ${round}.` : ""} `
    + (acted ? `It is ${turn}'s turn, and its Action this Round is made: no second one. End the turn with "> Combat: next" once it is done.` : `It is ${turn}'s turn: play it.`)
    + " Tell only what happens now: a blow, shot or Blast already told is not told again."
    + (note ? ` Since your last reply: ${note}` : "") + aloneWords(alone);
}

// ---------------------------------------------------------------- a fight no player character stands in (#226, alone.js)
export const QUIET_ROUNDS = 10;   // so long may it run and walk with no blow and no spell before code stops giving the DM turns
// for the DM, where no player has a character in it at all
export const aloneWords = (alone) => (alone && !alone.pcs
  ? ' No player character is in this fight, so nobody is waited for: play the turns on, as many in one reply as you like, each ended with "> Combat: next", until one side is down, has fled or has yielded. Then "> Combat: end".' : "");
// why: what alone.js ranOut() says. One line for the table, one for the DM's next prompt
const STILL = { idle: "nobody has moved, struck or cast a spell for a whole Round", quiet: `${QUIET_ROUNDS} Rounds have gone by with no blow and no spell` };
export const stillTable = (why) => `The fight stands still: ${STILL[why]}. Tell the DM how it goes on, or that it is over.`;
export const stillDM = (why, note = "") => `${HEAD} The fight stands still: ${STILL[why]}, so code gives you no more turns in it by itself, and the table was told. `
  + `When somebody says how it goes on, play it from there: send them at each other (the turn sheets say who is near), or end it with "> Combat: end".${note ? ` Before that: ${note}` : ""}`;

// Put a note into a line before its turn sheets (they stay last: private.js cuts from their head on).
const SHEETS = "\n[Turn sheets, from the DM Helper.";
export function withNote(text, note) {
  if (!note) return text;
  const t = String(text ?? ""), k = t.indexOf(SHEETS);
  return k < 0 ? t + note : t.slice(0, k) + note + t.slice(k);
}

// One "> Combat:" line's note: does it say the line did nothing (a refused line stops a run)?
export const combatRefused = (note) => /did nothing|failed in Foundry|wasn't understood|nobody of that name|could not start/i.test(String(note ?? ""));

// ---------------------------------------------------------------- Build 2: the sheet-rolled attack is kept
// Decision 5 (Dustin, 2026-12-03): an attack a PC rolls from the sheet is kept, never rolled again; code resolves that
// die as the attack when only one foe could be meant, otherwise the DM decides as for any roll nobody called.

// Why a PC's roll is not the case Build 2 keeps, or null when it is. f, plain values:
//   engine     the fight engine runs (the table's Gamemaster window is open, its switch on)
//   pc         the roller is a PC; attack: a weapon, or a trait with damage
//   targets    how many targets the test itself carries (the system then opened the attack itself)
//   defending  the actor is opposing an attack, or the test is a defence
//   reroll     a Fortune reroll or added SL of a roll that went where it went (not of one at nobody yet, #170)
//   fight      a fight runs on the PC's map; ownTurn: the tracker stands on the PC's token
export function sheetCase(f) {
  if (!f) return "no facts";
  if (!f.engine) return "the fight engine is off";
  if (!f.pc) return "not a PC";
  if (!f.attack) return "not an attack";
  if (Number(f.targets) > 0) return "the system has its target";
  if (f.defending) return "a defence";
  if (f.reroll) return "a reroll";
  if (!f.fight) return "no fight on the PC's map";
  if (!f.ownTurn) return "not the PC's turn";
  return null;
}

// Which foe it was at: the one the player targets, else the only foe Engaged with the PC. targeted, engaged:
// [{id, name, foe}] (foe: on the other side from the PC). beside: for a melee attack, the foes standing in its reach (nobody is
// Engaged before the first blow: in a rehearsal three rolls at the one foe beside a PC went to nobody). What the player targets wins even when it is not one foe:
// their pointing is the fact, and the DM gets it. -> {pick, by: "target" | "engaged" | "beside"} or {could: [names], why}
export function sheetFoe({ targeted = [], engaged = [], beside = [] } = {}) {
  const t = (targeted ?? []).filter((x) => x?.id);
  if (t.length === 1 && t[0].foe) return { pick: t[0], by: "target" };
  if (t.length) return { could: t.map((x) => String(x.name ?? "")), why: "targets" };
  const e = (engaged ?? []).filter((x) => x?.id && x.foe);
  if (e.length === 1) return { pick: e[0], by: "engaged" };
  if (e.length) return { could: e.map((x) => String(x.name ?? "")), why: "many" };
  const b = (beside ?? []).filter((x) => x?.id && x.foe);
  if (b.length === 1) return { pick: b[0], by: "beside" };
  return { could: b.map((x) => String(x.name ?? "")), why: b.length ? "beside" : "none" };
}

const orList = (names) => (names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`);

// The one fact added to the roll's line when code keeps nothing (why: many, beside, none, targets, refused, failed; near: the
// foes nearest to the PC, "Troll 6 yd"). It says who
// could be meant and never what the PC does (Rule Zero). at, by: the foe code meant, and how it was found.
export function sheetFact({ pc = "", why = "", could = [], at = "", by = "engaged", refusal = "", error = "", near = [] } = {}) {
  const head = ` (From the sheet on ${pc}'s turn, at no target.`;
  const tail = " Code resolved nothing: read the roll as one you did not call.)";
  // a shot the rules shut (Core p. 161): the roll is at nobody, so it takes no Fortune, and stands only should that change this turn
  const shut = " Code resolved nothing: that shot is not made. Ask what they do instead, and ask for no Reroll of it.)";
  // the roll waits for its foe while the turn lasts (fight-handback.js, #170)
  const wait = " Code resolved nothing yet: when their player targets one foe (T), this same roll becomes the attack on it. Ask which foe they mean and have them target it; ask for no second roll and no Reroll.)";
  const found = by === "target" ? `the foe ${pc}'s player targets` : by === "beside" ? `the only foe in ${pc}'s reach` : `the only foe Engaged with ${pc}`;
  if (why === "many") return `${head} Could be meant: ${orList(could)}, each Engaged with ${pc}.${wait}`;
  if (why === "beside") return `${head} Could be meant: ${orList(could)}, each in ${pc}'s reach.${wait}`;
  if (why === "targets") return `${head} Could be meant: ${orList(could)}, whom ${pc}'s player targets now (code takes only one foe targeted).${wait}`;
  if (why === "refused") return `${head} At ${at}, ${found}, but ${String(refusal).trim()}${shut}`;
  if (why === "failed") return `${head} At ${at}, ${found}, but code could not set the attack up (${error}).${tail}`;
  return `${head} Could be meant: no foe, as ${pc} is Engaged with none and targets none${near.length ? ` (nearest: ${near.join(", ")})` : ""}.${wait}`;
}
// A Melee or Ranged Skill rolled by itself in a fight is no attack and can never become one: the DM promised a player that it would
// once they targeted a foe, and their Turn and a Fortune point went for nothing (practice night, 2027-01-01, #222). fact: the words
// added to the roll's line; player: what its player reads
export const attackSkill = (name) => String(name ?? "").trim().match(/^(?:melee|ranged)\b(?:\s*\([^)]*\))?/i)?.[0] ?? null;
export const skillAlone = ({ pc = "", skill = "" } = {}) => ({
  fact: ` (That is the Skill alone, with no weapon: not an attack, and it cannot become one, whoever they target. No attack of ${pc}'s is made yet. If they meant a blow, say so, and have their player roll the weapon itself on their Turn, by the button of your "> Test for ${pc}: Attack on <token>" line or from the sheet with the foe targeted.)`,
  player: `That was the ${skill} Skill alone, not an attack: nothing was struck. For a blow on your Turn, target the foe (hover over it and press T) and click the weapon on your sheet, or press your attack button.`,
});
