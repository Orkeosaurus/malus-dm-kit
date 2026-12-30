// Every roll's modifiers held to the book (rules audit #156, #157): different Conditions do not stack (Core p. 167), and
// penalties stop at -30 and bonuses at +60 with Advantage on top (Core p. 162; Dustin, 2026-12-29). limits-engine.js has the rules.
// It is the last step before the dice, in whichever window rolls: the system's own TestWFRP.rollDices (10.1.2), which every
// kind of test goes through once its scripts have run, so whatever the dialog, the player, the DM's line or code (fight-odds.js,
// magic-pc.js) added is counted. What it changed goes on the card's list, and on the test for the DM's line (limitWords). Once a
// test: a reroll keeps its odds.
import { cardLines, holdModifiers, heldLines, moreAfter, worth } from "./limits-engine.js";
import { sayModifier } from "./fight.js";

const loc = (key, word) => { const v = globalThis.game?.i18n?.localize?.(key); return v && v !== key ? v : word; };
// the roller's own Conditions, by the words the system's penalty puts on the card's list
function conditionsOf(actor) {
  const out = [];
  for (const e of actor?.effects ?? []) {
    if (!e?.isCondition || e.disabled) continue;
    for (const s of e.scripts ?? []) if (s?.trigger === "dialog" && !s.options?.targeter) out.push({ name: e.name, label: s.Label });
  }
  return out;
}
// options.malusMinus: the penalties inside the one number the DM's line and the rules gave the test (npcAttack, panel.js, magic).
// -> what it changed on the modifier (0: nothing), or null for a test it leaves alone
export function holdRoll(test) {
  try {
    const pd = test?.preData, o = pd?.options;
    if (!o || o.malusLimits) return null;
    // an undefended blow's stand-in; a roll whose number was set by hand (the GM's edit, a stray shot's: fight-attack.js)
    if (test.context?.unopposed || test.context?.edited) return null;
    const lines = cardLines(test.context?.breakdown?.modifiersBreakdown, loc("Modifier", "Modifier"));
    const h = holdModifiers({ modifier: pd.testModifier, difficulty: pd.testDifficulty, lines, conditions: conditionsOf(test.actor),
      minus: Number(o.malusMinus) || 0, own: loc("WH.Dialog.Initial", "WH.Dialog.Initial") });
    const say = heldLines(h);
    o.malusLimits = { say: say.map((x) => x.say).join("; "), minus: h.minus, plus: h.plus };
    if (!say.length) return 0;
    pd.testModifier = (Number(pd.testModifier) || 0) + h.add;
    if (Number(pd.target)) pd.target = Number(pd.target) + h.add;   // a cast's or a prayer's, its modifiers in it already
    // "only the Size made it hit", "only the melee made it miss", "only the group did": by what each still changed
    if (h.low && o.engagedModifier) {
      const all = Number(o.engagedModifier), left = worth(h, all);
      o.engagedModifier = left;
      Object.assign(o.malusLimits, { low: h.low, lowAstray: h.low + all - left });   // without the melee the limit puts less back (strayCard)
    }
    if (o.sizeModifier) o.sizeModifier = worth(h, Number(o.sizeModifier));
    if (h.high && o.malusGroup?.bonus) o.malusGroup = { ...o.malusGroup, bonus: worth(h, Number(o.malusGroup.bonus)) };
    for (const x of say) sayModifier(test, x.n, x.label);
    return h.add;
  } catch (e) { console.warn("Malus limits | a roll's modifiers", e); return null; }
}
export function patchRolls() {
  const proto = globalThis.game?.wfrp4e?.rolls?.TestWFRP?.prototype, dice = proto?.rollDices;
  if (typeof dice !== "function" || dice.malusLimits) return false;
  proto.rollDices = async function (...args) {
    holdRoll(this);
    return dice.apply(this, args);
  };
  proto.rollDices.malusLimits = true;
  // A longer weapon's -10 comes once the two rolls meet (the system's opposed-test.js checkPostModifiers) and works the
  // attacker's number out again: it is inside the same limit
  const all = Object.getOwnPropertyDescriptor(proto, "targetModifiers");
  if (all?.get) Object.defineProperty(proto, "targetModifiers", { ...all, get() {
    const later = Number(this.preData?.postOpposedModifiers?.target) || 0, sides = this.preData?.options?.malusLimits;
    return all.get.call(this) + (later && sides ? moreAfter(sides, later) - later : 0);
  } });
  return true;
}
