// Every roll's modifiers held to the book (rules audit #156, #157): different Conditions do not stack (Core p. 167), and
// penalties stop at -30 and bonuses at +60 with Advantage on top (Core p. 162; Dustin, 2026-12-29). limits-engine.js has the rules.
// It is the last thing before the dice, in whichever window rolls: the system's own step (TestWFRP.runPreEffects), which every
// kind of test goes through, so whatever the dialog, the player, the DM's line or code (fight-odds.js, magic-pc.js) added is counted.
// What it changed goes on the card's list, and on the test for the DM's line (limitWords). Once a test: a reroll keeps its odds.
import { cardLines, holdModifiers, heldLines } from "./limits-engine.js";
import { sayModifier } from "./fight.js";

export const BUILD = "limits 2026-12-30 a (rules audit #156, #157)";   // change it with every push: the PC test reads it

const cardWord = () => { const w = globalThis.game?.i18n?.localize?.("Modifier"); return w || "Modifier"; };
// the roller's own Conditions, by the words the system's penalty puts on the card's list
function conditionsOf(actor) {
  const out = [];
  for (const e of actor?.effects ?? []) {
    if (!e?.isCondition || e.disabled) continue;
    for (const s of e.scripts ?? []) if (s?.trigger === "dialog" && !s.options?.targeter) out.push({ name: e.name, label: s.Label });
  }
  return out;
}
// -> what it changed on the modifier (0: nothing), or null for a test it leaves alone
export function holdRoll(test) {
  try {
    const pd = test?.preData, o = pd?.options;
    if (!o || o.malusLimits) return null;
    // an undefended blow's stand-in; a roll whose number was set by hand (the GM's edit, a stray shot's: fight-attack.js)
    if (test.context?.unopposed || test.context?.edited) return null;
    const h = holdModifiers({ modifier: pd.testModifier, difficulty: pd.testDifficulty, advantage: o.malusAdvantage,
      lines: cardLines(test.context?.breakdown?.modifiersBreakdown, cardWord()), conditions: conditionsOf(test.actor) });
    const held = heldLines(h);
    o.malusLimits = { say: held.map((x) => x.say).join("; ") };
    if (!held.length) return 0;
    pd.testModifier = (Number(pd.testModifier) || 0) + h.add;
    if (Number(pd.target)) pd.target = Number(pd.target) + h.add;   // a cast's or a prayer's, its modifiers in it already
    // "only the Size made it hit", "only the melee made it miss", "only the group did": by what each still changed
    if (h.low && o.engagedModifier) {
      const all = Number(o.engagedModifier), left = h.worth(all);
      o.engagedModifier = left;
      Object.assign(o.malusLimits, { low: h.low, lowAstray: h.low + all - left });   // without the melee the limit puts less back (strayCard)
    }
    if (o.sizeModifier) o.sizeModifier = h.worth(Number(o.sizeModifier));
    if (h.high && o.malusGroup?.bonus) o.malusGroup = { ...o.malusGroup, bonus: h.worth(Number(o.malusGroup.bonus)) };
    for (const x of held) sayModifier(test, x.n, x.label);
    return h.add;
  } catch (e) { console.warn("Malus limits | a roll's modifiers", e); return null; }
}
export function patchRolls() {
  const proto = globalThis.game?.wfrp4e?.rolls?.TestWFRP?.prototype, orig = proto?.runPreEffects;
  if (typeof orig !== "function" || orig.malusLimits) return false;
  proto.runPreEffects = async function (...args) {
    const got = await orig.apply(this, args);
    holdRoll(this);
    return got;
  };
  proto.runPreEffects.malusLimits = true;
  return true;
}
