// Fights by code (fight.js), a part: What the DM is told (pure): the line of every result, refusal, misfire, scatter, Blast and Deathblow. pages.py's look-ups match these words.
// fight.js holds the map of the parts and passes on what other files import.
import { fireWords } from "./blast-engine.js";   // scatter #120, Blast #121
import { PASSED } from "./late-spend.js";   // a Fortune spend after the hit landed (#105)
import { signed } from "./fight-lines.js";
import { DEAR_MS } from "./fight-rules.js";
import { ALONE, turnWords } from "./rounds-engine.js";   // whose turn, as the tracker stands (#210)

export const TAG = "[Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.]";
// "Lambert fell 4 yards (Core p. 166), landed +1 SL: counted as 2 yards. Rolled 1d10 + 6: 7 + 6 = 13."
function fallText(fall) {
  const how = fall.feet != null ? `${fall.feet} feet (${fall.yards} yards)` : `${fall.yards} yard${fall.yards === 1 ? "" : "s"}`;
  const l = fall.landed;
  const land = !l ? "" : l.pass ? `, landed ${signed(l.sl)} SL: counted as ${fall.counted} yard${fall.counted === 1 ? "" : "s"}`
    : `, landed ${l.sl < 0 ? l.sl : "-0"} SL: a failed landing takes nothing off`;
  const head = `fell ${how} (Core p. 166)${land}`;
  if (!fall.counted) return `${head}${l?.pass ? ", so no damage." : ": less than a yard, so no damage."}`;
  const r = fall.roll;
  return `${head}.${r ? ` Rolled ${r.formula}: ${r.die} + ${r.add} = ${r.total}.` : ""}`;
}
// An Engaged character's shot with no Pistol (Core p. 161: "You cannot make ranged attacks whilst Engaged, unless you are
// armed with a ranged weapon that has the Pistol Quality"): why the line did nothing, and what would work.
export const shotRefusal = (who, names = []) => `${who} is Engaged with ${names.length ? names.join(", ") : "a foe"}: no ranged attack without a Pistol (Core p. 161). Disengage first, attack in melee, or "> Do: not engaged ${who}" if you rule otherwise.`;
// A foe's melee attack at somebody it does not reach (#197): how far off they are, and how far it can still go this Turn.
const yd = (n) => `${Math.round(Number(n) * 10) / 10} yard${Number(n) === 1 ? "" : "s"}`;
export function reachRefusal(who, at, { yards, why, left = {} }) {
  if (why === "wall") return `a wall, a gate or a shut door stands between ${who} and ${at}: no melee attack through it. If the blow can go over or through it, write the line again with ", over".`;
  if (why === "air") return `one of ${who} and ${at} is in the air and the other is not: no melee attack. "> Move: <the flier> to <the other>, land" first, or write the line again with ", over" if the blow reaches all the same.`;
  const far = Math.max(left.run ?? 0, left.fly ?? 0), gone = left.moved ? `has moved ${yd(left.moved)} this Turn and ` : "";
  const can = far > 0 ? `can still go ${yd(far)}${left.walk ? ` (${yd(left.walk)} at a Walk)` : ""}: "> Move:" it up to them before its attack, or give it something else to do`
    : "can go no further this Turn: it does not reach them now, so tell no blow";
  return `${at} is ${yd(yards)} off, out of reach of a melee attack. ${who} ${gone}${can}.`;
}

// ---------------------------------------------------------------- a held hit (#103, brief held-hit-and-fortune-card.md)
// While a hit waits on its player the DM is told so in its digest (never a turn), and a "> Damage:" line that would
// apply the same hit a second time is refused. The card that said "Apply Damage" stays out of the digest (ownsCard).
export const HOLD_HEAD = "[Fight, from the DM Helper.]";
export function holdLine({ pc, player, seconds, moment = false } = {}) {
  const why = moment ? "they asked for a moment; up to 2 minutes" : `they may spend Fortune; up to ${Math.max(1, Math.round(Number(seconds) || 0))} seconds`;
  return `${HOLD_HEAD} A hit on ${pc} waits on ${player} (${why}). Code lands it and tells you what it did. Until that line comes: apply nothing (no "> Damage:"), do not tell the hit, and do not say what a spend would change (their private note says it). ${ALONE}`;
}
export const heldRefusal = (what, token) => `${HOLD_HEAD} "${what}" did nothing: the hit on ${token} was held for its player and code applies it once (its own line says what it did). For other harm, write the line again.`;
// What an attack's card said, for the line when code cannot finish it (the card itself stays out of the digest).
// c: {attacker, defender, winner, diff, damage, loc, blast (its yards, when the throw's roll struck), and for an
// Incendiary's hit ablaze, weapon (#121)}
export function cardText(c) {
  if (!c?.attacker || !c?.defender) return "";
  if (c.winner !== "attacker") return `The card said: ${c.defender} won against ${c.attacker}${c.diff ? ` by ${c.diff} SL` : ""}.`;
  const dmg = fireWords(c) ? `: ${fireWords(c)}` : c.damage != null && c.damage !== "" ? `: ${c.damage} damage${c.loc ? ` to the ${c.loc}` : ""}` : (c.loc ? `, ${c.loc}` : "");
  return `The card said: ${c.attacker} hit ${c.defender}${c.diff ? `, won by ${c.diff} SL` : ""}${dmg}.`;
}
// blastSaid: the Blast's own words when it went off before the failure ("" when it did not)
export function failLine({ error, applied = false, card = null, blastSaid = "" } = {}) {
  const said = applied ? "" : cardText(card);
  const fire = !blastSaid && card?.winner === "attacker" && fireWords(card) ? `"> Do: condition ${card.defender}, Ablaze ${card.ablaze}"` : "";   // an Incendiary's hit (#121)
  const missed = !blastSaid && card?.blast ? ` Its Blast ${card.blast} was not worked out: everyone else within ${card.blast} yards is caught too (Core p. 297).` : "";
  const hit = fire ? `The ${card.weapon} does no damage of its own, and its Ablaze was not given: write ${fire}.` : applied && !fireWords(card) ? "Its damage was applied." : "";
  const next = applied || blastSaid
    ? `${[hit, blastSaid && `${blastSaid} All of that was applied.`].filter(Boolean).join(" ")}${missed} Work out the rest by the book (a Critical Wound, Advantage).`
    : `Nothing was applied. Work it out by the book and ${fire ? `give its Ablaze with ${fire}` : "name its harm with a \"> Damage:\" line"}.${missed}`;
  return `${TAG} An attack could not be finished by code (${error}). ${said ? `${said} ` : ""}${next}`;
}

const testText = (t) => `${t.roll} against ${t.target} (${signed(t.sl)} SL${t.crit ? ", a Critical" : ""}${t.fumble ? ", a Fumble" : ""}${t.held ? `; ${t.held}` : ""})`;
function critText(c) {
  if (c.vehicle) return c.text;   // a vehicle takes no Critical Wound: what the books have instead (#129)
  if (c.deflected) return `${c.on}'s ${c.deflected} took 1 damage instead of a Critical Wound to the ${c.loc} (Critical Deflection, Core p. 299).`;
  if (c.error) return `A Critical Wound to ${c.on}'s ${c.loc} is due, but ${c.error}: roll it from the card.`;
  const mod = c.modifier ? ` ${signed(c.modifier)}` : "";
  const w = c.wounds && !/^0$/.test(String(c.wounds)) ? ` (${c.wounds} Wounds)` : "";
  // #53 (2026-11-23): "not yours to roll" alone read to the DM as "not the player's"; a PC's test names its roller
  const own = c.waits && c.rolls ? ` Its own test waits for ${c.rolls} in ${c.waits}: theirs to roll, never yours. Their button for it is there already: name it, call no test for it yourself. Its Wounds and Conditions land once it is rolled.`
    : c.waits ? ` Its own test waits in ${c.waits}: its Wounds and Conditions land once it is rolled there (the code could not roll it).`
    : c.autoRolled ? " Its own test was rolled by code in the open, and what it gives is applied." : "";
  return `Critical Wound to ${c.on}'s ${c.loc}, rolled ${c.roll}${mod}: ${c.name}${w}.${c.text ? ` ${c.text}` : ""}${own}`;
}
const advText = (adv) => {
  const e = Object.entries(adv ?? {});
  return e.length ? `Advantage: ${e.map(([who, n], i) => `${who} ${i === 0 ? "has " : ""}${n}`).join(", ")}.` : "";
};
const roundText = (f) => turnWords(f) || "No fight on the combat tracker.";

// The one line the DM gets for an attack. f: {attacker, defender, weapon, ranged, atk, def, unopposed, failedShot,
// winner, diff, hit: {loc, damage, wounds, before, after, ward, unknown, ablazeOnly (an Incendiary's, #121), none: why it does no harm (#131)}, crits, oops, notes, advantage, round, next}
// kept: what code keeps of it for a Round to come (fight-oops.js, #199); the rest of an Oops! is the DM's to play
// A Torn Muscle costs no Wound of itself (Core p. 160): told of "Wounds it costs" the DM took one (#211)
const COSTS_WOUNDS = new Set(["hurt"]);
// One of their own hit (Core p. 160): sl: the units die of the roll that fumbled, damage: the weapon's. Left at "play it" it was lost (#235)
const allyText = (o) => {
  const harm = (who) => `"> Damage: ${who}, ${o.damage ? o.damage + o.sl : `<the weapon's Damage + ${o.sl}>`}"`;
  return `(not applied: play it in your next reply, before anything else. Who is hit is a die's to say, a player's best: "> Roll for <PC>: 1d2, who it hits", with who is which, of those of ${o.who}'s own side in range. `
    + `The hit is at +${o.sl} SL: ${harm("<who>")}. Nobody in range: ${harm(o.who)} and "> Do: condition ${o.who}, Stunned").`;
};
// a reroll stands in a Fumble's place (fight-oops.js takeBackOops, #235); kept: what code kept of it and has taken back
export const oopsBack = ({ who, roll, kept }) => `${who}'s Fumble no longer stands, and its Oops! (rolled ${roll}) with it: ${kept ? `code has taken back "${kept}". Take back what else you told or noted of it.` : "take back what you told or noted of it."}`;
const oopsText = (o) => `${o.who} fumbled. Oops!, rolled ${o.roll}: ${o.text} ${o.kept ? `(${o.kept}: code keeps that, so tell it and do nothing for it${o.id === "last" ? "; the weapon's 1 Damage is yours to note" : ""}).`
  : o.id === "ally" ? allyText(o) : `(not applied: play it; ${o.id && !COSTS_WOUNDS.has(o.id) ? `it costs no Wounds, so no "> Damage:" line for it${o.id === "muscle" ? ": the torn muscle is all it gives" : ""}` : 'Wounds it costs are a "> Damage:" line'}).`}`;
// what came of it for the one attacked: their defence, the hit, what it did to them -> its sentences
function whatCame(f) {
  const out = [];
  if (f.def) out.push(`${f.defender} defended with ${f.def.how}: ${testText(f.def)}.`);
  else if (f.unopposed) out.push(`${f.defender} did not defend (${f.unopposed}).`);
  if (f.failedShot) out.push("Miss: the shot failed.", scatterText(f.scatter));   // a missed throw scatters (#120)
  else if (f.winner !== "attacker") out.push(f.def ? `Miss: ${f.defender} won by ${f.diff} SL.` : "Miss: the attack failed.");
  else if (f.hit?.unknown) out.push(`Hit, ${f.hit.loc}: the weapon has no damage number, so nothing was applied. Name it with a "> Damage:" line.`);
  else if (f.hit?.ablazeOnly) out.push(`Hit, ${f.hit.loc}: the ${f.weapon || "weapon"} does no damage of its own (Core p. 295: its Damage is Special, only its Ablaze).`);
  else if (f.hit?.none) out.push(`Hit, ${f.hit.loc}: no Damage. ${f.hit.none}`);   // an arrow in the wood of a wagon (#131)
  else if (f.hit) {
    out.push(`Hit, ${f.hit.loc}: ${f.hit.damage} damage${f.hit.ward ? ", but a Ward saved it" : `, ${f.hit.wounds} after armour and Toughness`}.`);
  }
  for (const c of f.crits ?? []) out.push(critText(c));
  // after the Critical Wounds, which cost Wounds of their own: the sheet as it ends up
  if (f.winner === "attacker" && !f.failedShot && f.hit && !f.hit.unknown && !((f.hit.ablazeOnly || f.hit.none) && f.hit.after === f.hit.before)) out.push(`${f.defender} Wounds ${f.hit.before} -> ${f.hit.after}.`);
  if (f.blast) out.push(blastText(f.blast));         // everyone else the Blast caught (#121), where it struck or landed
  if (f.misfire) out.push(misfireText(f.misfire));   // the shooter's own hit and the weapon gone (#119), then the Fumble's Oops!
  for (const o of f.oops ?? []) out.push(oopsText(o));
  out.push(...(f.notes ?? []));
  return out.filter(Boolean);
}
export function resultLine(f) {
  const out = [TAG, `${f.attacker} ${f.ranged ? "shot at" : "attacked"} ${f.defender}${f.weapon || f.by ? ` (${[f.weapon, f.by].filter(Boolean).join(", ")})` : ""}: ${testText(f.atk)}.`, ...whatCame(f)];
  const a = advText(f.advantage);
  if (a) out.push(a);
  out.push(roundText(f));
  // a held hit that landed: its time for Fortune is over, so the DM never offers it (#105 B4)
  if (f.held && f.winner === "attacker" && !f.failedShot && f.hit && !f.hit.unknown) out.push(PASSED);
  return out.filter(Boolean).join(" ");
}
// An attack at more than one (fight-area.js, #178 Build 2): what came of it for one of them, and the one line for the lot.
// g: {head: "Dragon breathed fire at Lambert (...)", count, atk, parts, besides, advantage, held, round, next}
export const areaPart = (f) => whatCame(f).join(" ");
export const areaLine = (g) => [TAG, `${g.head}: ${testText(g.atk)}, one roll against ${g.count === 1 ? "the one it takes in" : `each of the ${g.count} it takes in`}.`, ...g.parts, g.besides,
  advText(g.advantage), roundText(g), g.held ? PASSED : ""].filter(Boolean).join(" ");
// a Ghostly Howl: nobody rolls to hit or to avoid it. f: {who, name, spent, r, parts, besides, round, next}
export const howlLine = (f) => [TAG, `${f.who} howled (${f.name}, for ${f.spent} Advantage): it reaches everyone living within ${f.r} yards${f.parts.length ? "" : ", and nobody is"}.`, ...f.parts, f.besides, roundText(f)].filter(Boolean).join(" ");

// a player's Whirlwind of Death, rolled at nobody yet (fight-whirl.js). f: {who, roll, foes: [names] | none, seconds, round, next}
export function whirlLine(f) {
  const r = f.roll ?? {}, head = `${f.who} spins into a Whirlwind of Death: ${testText({ roll: r.roll, target: r.target, sl: Number(r.SL ?? 0), crit: false, fumble: !!r.fumble, held: f.held })}.`;
  if (!f.foes?.length) return `${TAG} ${head} They are Engaged with nobody, so it strikes nobody. ${roundText(f)}`;
  return `${TAG} ${head} It is one blow at everyone Engaged with them: ${andList(f.foes)}. Which of them opposes it is yours to pick: "> Do: whirlwind ${f.foes[0]}". Without your word the nearest does, in ${f.seconds} seconds. Tell no blow before code's line says how it went.${f.round ? ` Round ${f.round}.` : ""}`;
}
// Corrosive Blood (fight-after.js). f: {who, name, parts, round}
export const bloodLine = (f) => `${TAG} ${f.who} was wounded, and its ${f.name} sprays everyone Engaged with it, 1d10 Damage each. ${f.parts.join(" ")}${f.round ? ` Round ${f.round}.` : ""}`;
// a Grudgebuster's second blast: where it bounded to (scatterShot's record)
export function bounceText(s) {
  if (s.error) return `It should bound on and burst a second time (Blast 3), but code could not work out where (${s.error}): do it by its text.`;
  if (s.feet) return `It bounds on (1d10 = ${s.d10}) and does not burst again.`;
  return `It bounds on ${fmtYd(s.yards)} yards, ${s.words} (1d10 = ${s.d10}, 2d10 = ${s.rolled}), and bursts a second time.`;
}

// The line for a "> Damage:" line. f: {who, amount, loc, ignore, lost, before, after, ward, crits, notes, round, next}
export function damageLine(f) {
  const ign = { armour: ", ignoring armour", toughness: ", ignoring Toughness", all: ", ignoring armour and Toughness" }[f.ignore] ?? "";
  const byYards = f.fall?.yards != null;
  if (byYards && !f.fall.counted) return [TAG, `${f.who} ${fallText(f.fall)}`, ...(f.notes ?? []), f.round ? roundText(f) : ""].filter(Boolean).join(" ");
  const out = [TAG];
  if (byYards) out.push(`${f.who} ${fallText(f.fall)}`);
  out.push(`${f.who} took ${f.amount} damage${f.loc ? ` to the ${f.loc}` : ""}${f.fall && !byYards ? ` from a fall${ign} (Core p. 166)` : ign}:`);
  out.push(f.ward ? "a Ward saved it." : `${f.lost} Wounds lost.`);
  for (const c of f.crits ?? []) out.push(critText(c));
  if (!f.ward) out.push(`${f.who} Wounds ${f.before} -> ${f.after}.`);   // after the Critical Wounds' own
  out.push(...(f.notes ?? []));
  if (f.round) out.push(roundText(f));
  return out.join(" ");
}
// The line for a cart or coach driven at someone (vehicle-wreck.js, #131). f: {round, next}
export const runDownLine = (text, f) => `${TAG} ${text} ${roundText(f)}`;
export const refusedLine = (what, why) => `${TAG} "${what}" did nothing: ${why}`;
// a blow that still waits for a player's defence (#209): the DM's digest while it does, and the DM's own line that calls it off
export const waitLine = ({ foe, pc, player }) => `${HOLD_HEAD} ${foe}'s attack on ${pc} waits for ${player} to defend: tell nothing of how it ends. No other roll of ${pc}'s answers it, unless you let a Skill defend (Core p. 159): "> Test for ${pc}: Charm, as a defence". If what the players say or do stops the blow, call it off: "> Attack: ${foe} on ${pc}, called off". ${ALONE}`;
export const calledOffLine = ({ foe, pc, acted = false }) => `${TAG} ${foe}'s attack on ${pc} is called off: it strikes nobody, nobody defends against it, and nothing is applied.${acted ? ` ${foe}'s Action this Round is made all the same.` : ""}`;
export const noCallOff = (what, foe, pc) => refusedLine(what, `no attack of ${foe}'s waits for ${pc}'s defence now. One that is defended, or has hit, is played out.`);
// a foe's second "> Attack:" in one Round (#141, fight-chain.js secondAction)
export const secondActionLine = (what, who, { lost = false } = {}) => refusedLine(what, `${lost ? `${who} lost this Round's Action to an Oops! (Core p. 160). Tell no blow. ` : `${who}'s Action this Round is made, and it has only the one. Tell no second blow. `}` +
  `Its turn ends with "> Combat: next". Only if a rule gives it one more attack this Round (a trait, Frenzy), write the line again with ", extra".`);

// a sheet attack still at nobody when its turn ended (#203, fight-handback.js turnPassed). x: {pc, weapon, roll, fumble}
export const nothingText = (x) => `Your ${x.weapon} roll${x.roll != null ? ` of ${x.roll}` : ""} had no target, and ${x.pc}'s turn is over: nothing came of it.`;
export const nothingLine = (x) => `${x.pc}'s ${x.weapon} roll${x.roll != null ? ` of ${x.roll}` : ""} on their turn was at nobody, and the turn is over: nothing came of it, and their player was told. `
  + `Tell no hit and no harm of it.${x.fumble ? " (The dice were a Fumble: code rolled no Oops! or misfire for it.)" : ""}`;
// a foe's "> Attack:" before its turn (#203, fight-table.js beforeIt). it: {name, pc, code}, whose turn comes first; code: a swarm's (#176)
export const beforeTurnLine = (what, who, it) => refusedLine(what, `${it.pc ? `${it.name}'s turn comes first, and only their player ends it: wait for them.`
  : it.code ? `${it.name}'s turn comes first, and code plays it by itself: write the line again once the tracker has gone on.`
  : `${it.name}'s turn comes first, and it has not acted this Round: play it, or pass it with "> Combat: next".`} Tell no blow of ${who}'s yet. Only if a rule lets it strike out of its turn, write the line again with ", extra".`);

// a player character's second attack stopped before its dice (#200): what their player reads, and what the DM does
export const ownSecondText = (who, { lost = false, furious = false } = {}) => `${lost ? `${who} lost this Round's Action to an Oops! (Core p. 160)` : `${who}'s Action this Round is made, and it has only the one`}, so no dice were rolled. `
  + (furious ? "Your Furious Assault goes by its button on the note in the chat. " : "") + "Move if you still can, or press End my turn. If a rule gives you this attack, say so in the chat: the DM can offer it.";
// ... and any attack of one who is Stunned (#235)
export const stunnedText = (who) => `${who} is Stunned: no Action on their Turn (Core p. 169), so no dice were rolled. Move up to half as far as usual, or press End my turn. They can still defend themselves.`;
export const stunnedLine = (who, weapon) => `Code stopped an attack of ${who}'s${weapon ? ` (${weapon})` : ""} before the dice: they are Stunned, no Action on their Turn (Core p. 169), and their player was told so. Tell no blow of it, and offer none until it has gone.`;
export const ownSecondLine = (who, weapon, { lost = false } = {}) => `Code stopped a second attack of ${who}'s${weapon ? ` (${weapon})` : ""} before the dice: their Action this Round is ${lost ? "lost to an Oops! (Core p. 160)" : "made"}, `
  + `and their player was told so. Tell no blow of it. Only if a rule gives them the attack, offer it: "> Test for ${who}: Attack on <token>, free" for a free attack, or ", extra" for one more (Frenzy).`;

// a run left where it stood because the table asked to stop (the lines dropped follow: blows-engine.js stopNote)
export const haltedLine = (turn) => `${TAG} The fight stands still${turn ? ` on ${turn}'s turn` : ""}, and the tracker keeps it so for next time.`;

// what runLine says of a "> Move:" that ended where the mover's Walk or Run ends (npc.js planMove): it was made, as far as
// the rules let it, so a run goes on past it (panel/do_lines.py SHORT_WALK reads the same) -> the fact, or ""
export const shortWalk = (said) => (String(said ?? "").match(/^(?:failed:\s*)?\[Move\]\s*(.+ walked [\d.]+ yards toward .+ and stopped [\d.]+ yards short, .+: its (?:Walk|Run|Flight|crawl) is .+)$/is)?.[1] ?? "").trim();
export const fellShort = (line, fact) => `${TAG} "${line}" fell short: ${fact}`;

// ---------------------------------------------------------------- a PC's death, and Fate (#138, fate.js; Core p. 170)
export const fateLines = (pc) => `"> Do: fate ${pc}, another day" (Die Another Day: out of this encounter) or "> Do: fate ${pc}, missed" (How Did That Miss?: they fight on)`;
// fate: what is left on their sheet. The bridge reads "is Death, and nobody has chosen yet" and the first line (panel/dying.py, #230)
const fateSaves = (pc, fate) => (fate === 0 ? "is Death, and they have no Fate left: it stands."
  : `is Death, and nobody has chosen yet: whether Fate saves them, and how, is their player's word alone. Until it comes nobody is dead: tell how hard the blow lands, not that it kills, and ask for no last moment. `
    + `Put both ways to the player (Core p. 170); they answer in the chat, there is no button for it. Once they named one: ${fateLines(pc)}.`);
export const deathLine = (pc, fate) => `${pc}'s Critical Wound ${fateSaves(pc, fate)}`;
const out = (pc) => `${pc} is out of this encounter by Die Another Day (Core p. 170)`;
export const outUnhurt = (pc) => `${out(pc)}: nothing in it can hurt them.`;
export const outNoPart = (pc) => `${out(pc)}: they take no further part in it, so they attack nobody.`;
export const outWhy = (pc) => `${outUnhurt(pc)} Write the line at somebody still in the fight, or tell what the foe does instead.`;
export const outRefusal = (what, pc) => refusedLine(what, outWhy(pc));

// ---------------------------------------------------------------- a blow at a PC who lies Unconscious (#113, fight-finish.js)
// f: {what: the DM's line, foe, pc, round, next}. blowHeld's text is the bridge's (magi_vote.foe_words)
export const blowHeld = (f) => `${TAG} "${f.what}" waits: the MAGI voted on it. ${f.text}${f.round ? ` ${roundText(f)}` : ""}`;
export const blowWaits = (f) => refusedLine(f.what, `${f.foe}'s blow at ${f.pc} lands ${f.when}. The others have their chance to stop it first.${f.round ? ` ${roundText(f)}` : ""}`);
export const blowOff = (f) => refusedLine(f.what, `${f.why}, so no blow at ${f.pc} now, and any warning of it is over. Play what stands in the way.`);
export const blowDecided = (f) => refusedLine(f.what, f.does === "take"
  ? `the MAGI's answer holds: ${f.foe} takes ${f.pc} and does not strike. Tell how it drags them off, robs them or holds them.`
  : `the MAGI's answer holds: ${f.foe} leaves ${f.pc} lying. Write its line at somebody still standing, or tell where it goes.`);
export const blowLands = (f) => `${TAG} ${f.foe}'s blow${f.weapon ? ` (${f.weapon})` : ""} kills ${f.pc} where they lie Unconscious, with no roll (Core p. 169). It ${fateSaves(f.pc, f.fate)} ${roundText(f)}`;

// A weapon with the Reload flaw and nothing in it cannot shoot (Core: Reload, an Extended Test for its rating in SL).
// WFRP4e 10.1.2's setupWeapon then starts its reload test and builds its dialog with no context, which throws
// "reading 'corruption'" (PC step 2026-11-23: wfrp4e.js WeaponDialog.setupData 21404-21408 returns {abort}, and
// warhammer-lib's _setupTest never looks): the engine never sends one there.
export const unloaded = (item) => item?.type === "weapon" && !!item.system?.loading && !item.system?.loaded?.value;
// The line for an NPC whose shot went on reloading. f: {who, weapon, need, have, loaded, skill, error, round, next}
export function reloadLine(f) {
  const head = `${TAG} ${f.who} did not shoot: the ${f.weapon} was not loaded (Reload ${f.need}).`;
  if (f.error) return `${head} Reloading it is its Action, an Extended Test for ${f.need} SL, and reloading it by code failed (${f.error}): play it by the book.${f.round ? ` ${roundText(f)}` : ""}`;
  return `${head} Its Action went on reloading it, an Extended ${f.skill} Test: ${f.have} of ${f.need} SL, ${f.loaded
    ? "loaded: it can shoot on a later turn" : "not loaded yet (each Action it spends goes on with it)"}. ${roundText(f)}`;
}
// How long a misfire waits before it lands: a PC's while they hold Fortune and the roll was not rerolled with it already
export const misfireHoldFor = ({ pc = false, fortune = 0, rerolled = false } = {}) => (pc && Number(fortune) > 0 && !rerolled ? DEAR_MS : 0);
// The misfire's part of the line. m: {who, weapon, damage, units, loc, lost, before, after, ward, crits, notes, destroyed,
// left: how many of a stack are left, spent: a thrown one the throw spent, kept: why the weapon is still on the sheet,
// error: why code could not apply the hit}
export function misfireText(m) {
  const head = `${m.who}'s ${m.weapon} misfired (Core p. 160): it exploded in their hand`;
  const gone = !m.destroyed ? `The ${m.weapon} is destroyed, but taking it off ${m.who}'s sheet failed (${m.kept ?? "unknown"}).`
    : m.spent ? `The ${m.weapon} is destroyed: the one thrown, spent by the throw.`
      : m.left ? `The ${m.weapon} is destroyed: one off ${m.who}'s sheet, ${m.left} left.` : `The ${m.weapon} is destroyed: off ${m.who}'s sheet.`;
  if (m.error) {
    const dmg = m.damage != null ? `${m.damage} damage to their ${m.loc}, the units die as its SL` : `the weapon's Damage plus the units die (${m.units}) to their ${m.loc}`;
    return `${head}, and applying it by code failed (${m.error}). By the book it is ${dmg}: name it with a "> Damage:" line. ${gone}`;
  }
  const out = [`${head}.`];
  out.push(m.ward ? `${m.damage} damage to their ${m.loc}, but a Ward saved it.`
    : `${m.damage} damage to their ${m.loc}, the units die as its SL: ${m.lost} after armour and Toughness.`);
  for (const c of m.crits ?? []) out.push(critText(c));
  if (!m.ward) out.push(`${m.who} Wounds ${m.before} -> ${m.after}.`);   // after the Critical Wounds' own
  out.push(...(m.notes ?? []), gone);
  return out.join(" ");
}
// The line for a misfire whose shot's target left the map while it waited (no shot line to ride on).
// f: {who, weapon, atk: {roll, target, sl, fumble}, misfire: misfireText's record, oops: [{who, roll, text}]}
export function misfireAloneLine(f) {
  return [TAG, `${f.who} shot${f.weapon ? ` (${f.weapon})` : ""}: ${testText(f.atk)}. Miss: the shot failed, and its target is no longer on the map.`,
    misfireText(f.misfire), ...(f.oops ?? []).map(oopsText)].join(" ");
}
// The DM's digest while a PC's misfire waits (as holdLine for a held hit)
export function misfireHoldLine({ pc, player, weapon, seconds } = {}) {
  return `${HOLD_HEAD} ${pc}'s ${weapon || "weapon"} misfired, and it waits on ${player} (they may spend Fortune to reroll the shot; up to ${Math.max(1, Math.round(Number(seconds) || 0))} seconds). ` +
    `Code lands it and tells you what it did. Until that line comes: apply nothing (no "> Damage:"), do not tell the misfire, and do not say what a spend would change (their private note says it). ${ALONE}`;
}

// ---------------------------------------------------------------- scatter and Blast (Core pp. 163, 297, 295; #120, #121)
// The rules and the geometry: blast-engine.js. A missed throw (weapon group Throwing, or Explosives by Dustin's answer 2)
// scatters: code rolls 1d10 and 2d10 in the open, keeps it to half the distance to the target, and lands it (a wall that
// stops movement stops it short). A weapon with Blast that struck, or a scattered one where it lands, catches everyone
// within its yards with no test (p. 297: "All Characters within"; put to Dustin 12-20): the one struck takes the attack's own hit
// and no second one; every other one, the thrower too, takes the attack's damage (SL + Damage as the system works it
// out; the weapon's Damage alone after a scatter, his answer 4) on a hit location rolled for each in the open, by
// the system's applyDamage (spellHarm: armour, Toughness, Critical Wounds, 0 Wounds, Advantage lost). An Incendiary gives
// each one it reaches 1+SL Ablaze (1 after a scatter), the one struck too. A defence that beat the throw spares only
// the one who made it. A hidden token in reach is named, not hit: it is the DM's to say whether they are there; so is
// one behind a wall that stops movement (the book does not say whether a wall stops a Blast). An untrained thrower's
// weapon has no Qualities (Core p. 294), so no Blast: the line says why, and an Incendiary still burns the one struck.
// A PC caught goes the way a spell's harm on a PC goes (spellHarm: their Critical Wound test in their window, Death's
// Fate note); there is no defence for Fortune to reroll, so no wait.
export const fmtYd = (n) => String(Math.round(Number(n) * 10) / 10);
const andList = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : String(xs[0] ?? ""));
// The scatter's part of the line. s: {weapon, target, d10, rolled, yards, apart, half, capped, feet, words, wall, near,
// error}
export function scatterText(s) {
  if (!s) return "";
  if (s.error) return `The ${s.weapon} scatters (Core p. 163), but code could not work out where (${s.error}): roll 1d10 on the diagram and 2d10 yards, no more than half the distance to ${s.target}, and say where it lands.`;
  const dice = s.feet ? `1d10 = ${s.d10}` : `1d10 = ${s.d10}, 2d10 = ${s.rolled} yards${s.capped ? `, no more than half the ${fmtYd(s.apart)} yards to ${s.target}: ${fmtYd(s.yards)}` : ""}`;
  const where = s.feet === "thrower" ? "at the thrower's feet" : s.feet === "target" ? `at ${s.target}'s feet` : `${fmtYd(s.yards)} yards from ${s.target}, ${s.words}`;
  const near = s.near?.length ? ` It came down next to ${andList(s.near)}.` : "";
  return `The ${s.weapon} scattered (Core p. 163; ${dice}): it landed ${where}${s.wall ? ", stopped short by a wall" : ""}.${near}`;
}
// One the Blast caught. v: {name, pc, yards, struck, defended, amount, loc, lost, before, after, ward, crits, notes, ablaze,
// ablazeFailed (the Ablaze the system refused), ablazeOnly (the hit did nothing else), had (burning already from this
// throw's Blast), error}
function caughtText(v) {
  const fire = v.ablaze ? `${v.ablaze} Ablaze`
    : v.ablazeFailed ? `${v.ablazeFailed} Ablaze, but giving it failed ("> Do: condition ${v.name}, Ablaze ${v.ablazeFailed}")` : "";
  if (v.struck && v.defended) return `It went off at ${v.name}'s feet, but their defence beat the throw: they are spared.`;
  if (v.struck && v.had) return `${v.name}, struck too, already has the Ablaze from this throw's Blast: no second.`;
  if (v.struck) return fire ? `${v.name}, the one it struck, ${v.ablazeOnly ? "" : "also "}gets ${fire}.` : "";
  // on an airship's deck (#148 Build 2): a Dodge at the Blast's size comes first
  if (v.dodge === "spared") return `${v.name}, on the deck, got clear of the Blast (${v.how} Dodge Test passed): no harm.`;
  if (v.dodge === "owed") return `${v.name} (a PC), on the deck, owes ${v.how} Dodge Test to get clear of the Blast: failed, its ${v.amount} damage lands by code. Tell nothing of it until that roll.`;
  const head = `${v.name}${v.pc ? " (a PC)" : ""}, ${fmtYd(v.yards)} yards off${v.dodge === "failed" ? `, on the deck (${v.how} Dodge Test failed)` : ""}:`;
  if (v.error) return `${head} code could not apply its ${v.amount} damage (${v.error}): name it with a "> Damage:" line.${fire ? ` ${v.ablazeFailed ? fire : `${fire} given`}.` : ""}`;
  const out = [], to = v.loc === "roll" ? "a hit location the system rolled" : `the ${v.loc}`;
  if (v.amount) out.push(v.ward ? `${head} ${v.amount} damage to ${to}, but a Ward saved it${fire ? `; ${fire}` : ""}.`
    : `${head} ${v.amount} damage to ${to}, ${v.lost} after armour and Toughness${fire ? `, and ${fire}` : ""}.`);
  else out.push(`${head} ${fire || "nothing"}.`);
  for (const c of v.crits ?? []) out.push(critText(c));
  if (v.amount && !v.ward) out.push(`${v.name} Wounds ${v.before} -> ${v.after}.`);
  out.push(...(v.notes ?? []));
  return out.join(" ");
}
// How the DM gives by hand what code left of a Blast: the weapon's damage, an Incendiary's Ablaze, or both
const byHand = (b) => [b.damage || !b.incendiary ? `name their harm with "> Damage:" lines` : "",
  b.incendiary ? `give each their Ablaze with "> Do: condition <name>, Ablaze ${b.ablaze || "1+SL"}"` : ""].filter(Boolean).join(" and ");
// The Blast's part of the line. b: {weapon, rating, unused, where, scattered, sl, amount, damage, incendiary, ablaze,
// hit, sheltered, hidden, error}
export function blastText(b) {
  if (!b) return "";
  if (!(Number(b.rating) > 0)) {   // no Blast went off: an untrained thrower's weapon lost it; an Incendiary still burns the one struck
    const out = [b.unused ? `The ${b.weapon}'s Blast ${b.unused} does not work: its thrower is not trained in its skill, and an untrained user's weapon has no Qualities (Core p. 294). Nobody${b.scattered ? "" : " else"} is caught.` : ""];
    for (const v of b.hit ?? []) out.push(caughtText(v));
    if (b.error) out.push(`Code could not finish it (${b.error}): what is left is yours, ${byHand(b)}.`);
    return out.filter(Boolean).join(" ");
  }
  const head = `Blast ${b.rating} (Core p. 297): everyone within ${b.rating} yards of ${b.where} is caught, ${(b.hit ?? []).some((v) => v.dodge) ? "with no test to avoid it but an airship's deck's Dodge" : "with no test to avoid it"}`;
  const rule = b.scattered ? "the weapon's Damage, no SL, after a scatter" : `the weapon's Damage + ${b.sl} SL`;
  if (b.error) {
    const done = (b.hit ?? []).map(caughtText).filter(Boolean).join(" ");
    return `${head}, but code could not work it out (${b.error}): ${byHand(b)}${b.damage ? ` (${rule})` : ""}.${done ? ` Done already, not again: ${done}` : ""}`;
  }
  const how = b.damage ? `${b.amount} damage each (${rule}) on a hit location rolled for each` : `no damage of its own`;
  const fire = b.incendiary ? `, and ${b.ablaze} Ablaze each (Core p. 295, ${b.scattered ? "1 after a scatter" : "1+SL"})` : "";
  const out = [`${head}: ${how}${fire}.`];
  const others = (b.hit ?? []).filter((v) => !v.struck);
  for (const v of b.hit ?? []) { const t = caughtText(v); if (t) out.push(t); }
  if (!others.length) out.push(`Nobody else was within it.`);
  if (b.sheltered?.length) out.push(`Within it but behind a wall, not hit by code: ${andList(b.sheltered)}. The book does not say whether a wall stops a Blast: your call; if it reaches them, ${byHand(b)}.`);
  if (b.hidden?.length) out.push(`Hidden tokens within it, not hit by code: ${andList(b.hidden)}. If they are really there, ${byHand(b)}.`);
  if (b.away?.length) out.push(`Within it, but not hit, for their player is not in the game and they take no part: ${andList(b.away)}. Tell no harm to them.`);
  return out.join(" ");
}
// The DM's digest while a PC's missed Blast weapon waits on their Fortune before it scatters (as misfireHoldLine)
export function scatterHoldLine({ pc, player, weapon, seconds } = {}) {
  return `${HOLD_HEAD} ${pc}'s ${weapon || "weapon"} missed and will scatter and go off where it lands, and it waits on ${player} (they may spend Fortune to reroll the throw; up to ${Math.max(1, Math.round(Number(seconds) || 0))} seconds). ` +
    `Code lands it and tells you what it did. Until that line comes: apply nothing (no "> Damage:"), do not tell where it lands, and do not say what a spend would change (their private note says it). ${ALONE}`;
}
// What activated it (deathblowWhy's answer), in the line's words
const DEATHBLOW_WHY = { kill: (d) => `${d} fell to a single blow`, swarm: () => "a Swarm's strike (p. 342)", size: () => "a strike on a smaller foe (Size, p. 341)" };
// The line's words for a step. f: {attacker, defender, pc, wsb, step: deathblowStep's answer}
export function deathblowNote({ attacker, defender, pc = false, wsb = 0, step } = {}) {
  if (!step) return "";
  const out = [];
  if (step.sameFoe) out.push(`${defender} was already attacked by ${attacker} this Turn: a Deathblow never takes the same one twice (Core p. 160).`);
  if (!step.why) return step.deathblowAttack ? [...out, `That Deathblow attack did not kill: ${attacker}'s Deathblows end for this Turn.`].join(" ") : out.join(" ");
  const what = DEATHBLOW_WHY[step.why];
  const head = `Deathblow (Core p. 160, on at this table): ${what(defender)}`;
  if (step.ended) return [...out, `${head}, but ${attacker}'s Deathblows ended this Turn with the one that did not kill.`].join(" ");
  if (!step.offer) return [...out, `${head}, but ${attacker} has no Deathblow left this Turn (Weapon Skill Bonus ${wsb}).`].join(" ");
  const into = step.why === "kill" ? ` may step into ${defender}'s place and` : " may";
  const n = `${step.left} of ${wsb} left this Turn; never the same one twice`;
  const how = pc
    ? `That is the player's choice: say ${attacker} may, and ask; their yes is a "> Test for ${attacker}: Attack on <token>" line this Turn.`
    : `If it does, its next "> Attack:" this Turn${step.why === "kill" ? ` (to step in first: "> Move: ${attacker} to ${defender}, not engaged")` : ""}.`;
  return [...out, `${head}, so ${attacker}${into} attack another foe within reach (${n}). ${how}`].join(" ");
}
// what the DM is told of a stray shot: s {at, roll, target, unmod, die}
export const strayText = (s) => `Shooting into Melee (Core p. 162, on at this table): the shot was at ${s.at}, ${s.roll} against ${s.target} with the -20 for a target in a melee, a miss; without it ${s.roll} against ${s.unmod}, so it hit one of those Engaged with ${s.at} instead${s.die ? ` (picked at random, ${s.die})` : ""}.`;
export const groupText = (g) => `Shooting into a Group (Core p. 162): the shooter did not care whom it hit, so no -20; ${g.bonus ? `+${g.bonus} for a group of ${g.n}` : `no bonus for a group of ${g.n}`}, and the shot was at ${g.pick}${g.die ? ` (picked at random from ${g.of}, ${g.die})` : ""}.`;
// with the engine switched off the DM's attack and damage lines do nothing: the DM is told so and works it out
export const offLine = (line) => `[Fight, from the DM Helper.] "${line}" did nothing: fights by code is switched off in this world (Malus Narrator setting "Code resolves attacks in a fight"). Work it out by the book: roll it yourself, and set Wounds with wfrp4e-update-actor.`;
