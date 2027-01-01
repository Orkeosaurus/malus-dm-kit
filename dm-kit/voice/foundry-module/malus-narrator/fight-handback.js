// Fights by code (fight.js), a part: a sheet attack at no target that code handed back: a foe targeted afterwards takes the same roll (#170), or it is told that nothing came of it (#203).
// fight.js holds the map of the parts and passes on what other files import.
// A PC's attack rolled from the sheet on their own turn at no target, with no one foe it could be at, is resolved on nobody
// (fight-attack.js keepSheetAttack). While that turn lasts the roll waits: the moment its player targets one foe (T), the
// same die becomes the attack on it, by the same route. Until then no Fortune can be spent on it (late-spend.js spendShut):
// a point spent on a roll at nobody bought nothing (practice fight night 2026-12-29). A new attack of theirs, or an attack
// the DM's line offers them, takes its place.
// The roll's own card carries it: flags["malus-narrator"].nobody = {combat, round, who (the combatant whose turn it is),
// off (another attack took its place)}, null once it is at someone. All of it runs in the roller's own window.
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { keepSheetAttack } from "./fight-attack.js";
import { G, MOD, fightOn, isAttack, rollerToken, isTableGM, modeOf, nameOf } from "./fight-table.js";
import { nothingText, nothingLine } from "./fight-words.js";

const TARGET_MS = 400;   // pointing at another foe lets go of the first: read the targets once they stand still
const flagOf = (m) => m?.flags?.[MOD]?.nobody ?? null;
const testOf = (m) => { try { return m?.system?.test ?? null; } catch { return null; } };
const set = async (m, v) => { try { await m.setFlag(MOD, "nobody", v); } catch (e) { console.warn("Malus fight | handed back", e); } };

// this roll is at nobody yet
export async function handBack(msg, td) {
  const c = fightOn(td?.parent);
  if (msg && c?.combatant) await set(msg, { combat: c.id, round: c.round, who: c.combatant.id, off: false });
}
// does it wait for a foe still: its turn stands, and no other attack took its place
export function waitsForFoe(m) {
  const f = flagOf(m), c = f && !f.off ? G().combats?.get?.(f.combat) : null;
  return !!c?.started && c.round === f.round && c.combatant?.id === f.who;
}
const waiting = (actor = null) => [...(G().messages?.contents ?? [])].slice(-100).filter((m) => (m.author?.id ?? null) === G().user?.id && waitsForFoe(m)
  && (!actor || testOf(m)?.actor?.uuid === actor.uuid));
// a new attack of this PC's: an earlier roll at nobody waits no more
export function anotherAttack(test) {
  if (!isAttack(test) || test.actor?.isOpposing || test.context?.defending) return;
  for (const m of waiting(test.actor)) if (m.id !== test.context?.messageId) set(m, { ...flagOf(m), off: true });
}

// The turn is over and the roll still at nobody: it came to nothing, and nobody was told (a misfire that never was, second practice
// night, #203). Its player hears it in their own window, the DM on its next prompt from the table's. c: the fight; over: it has ended
const heard = new Set();
export function turnPassed(c, { over = false } = {}) {
  for (const m of [...(G().messages?.contents ?? [])].slice(-200)) {
    const f = flagOf(m);
    if (!f || f.off || f.told || f.combat !== c?.id || heard.has(m.id) || (!over && c.round === f.round && c.combatant?.id === f.who)) continue;
    const mine = (m.author?.id ?? null) === G().user?.id;
    if (!mine && !isTableGM()) continue;
    heard.add(m.id);
    const t = testOf(m), x = { pc: nameOf(t?.actor), weapon: t?.item?.name ?? "attack", roll: t?.result?.roll ?? null, fumble: !!t?.result?.fumble };
    if (mine) globalThis.ui?.notifications?.info?.(nothingText(x));
    if (!isTableGM()) continue;
    set(m, { ...f, told: true });
    try { globalThis.DMHelperWatch?.say?.(nothingLine(x), modeOf(c.scene)); } catch (e) { console.warn("Malus fight | nothing came of it", e); }
  }
}

let timer = null;
// panel.js: this login's targets changed. offered: (actor) => has the DM's line offered them an attack? Then that one is it
export function targetsChanged(offered = () => false) {
  clearTimeout(timer);
  timer = setTimeout(() => atTarget(offered).catch((e) => console.warn("Malus fight | handed back", e)), TARGET_MS);
}
// -> the foe's name when the waiting roll became the attack on it, else null
export async function atTarget(offered = () => false) {
  if ((G().user?.targets?.size ?? 0) !== 1) return null;
  const m = waiting().at(-1), test = testOf(m);
  if (!test?.actor || offered(test.actor)) return null;
  const td = rollerToken(test);
  if (!td) return null;
  const r = await keepSheetAttack(test, td);
  if (r?.refusal) globalThis.ui?.notifications?.warn?.(r.refusal);
  if (!r?.carried) return null;
  await set(m, null);
  globalThis.ui?.notifications?.info?.(`Your roll is the attack on ${r.carried} now. No second roll.`);
  return r.carried;
}
