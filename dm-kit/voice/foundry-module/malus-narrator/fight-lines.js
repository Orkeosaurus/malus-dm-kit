// Fights by code (fight.js), a part: Reading the DM's lines (pure): names, hit locations, "> Attack:", "> Damage:", a fall, "> Test for".
// fight.js holds the map of the parts and passes on what other files import.
import { outnumberWord } from "./npc-rules.js";   // outnumbering by code (#85 Build 2)
import { addModifier } from "./limits-engine.js";   // a line's penalties kept apart, for the book's limit (#156)
import { vehicleWord } from "./vehicle-engine.js";   // a blow at a vehicle: moving, standing still, a called shot (#129)

// ====================================================================== pure parts
export const lc = (s) => String(s ?? "").trim().toLowerCase();
export const normName = (s) => lc(s).replace(/[*_`"“”]/g, "").replace(/^the\s+/, "").replace(/\s+/g, " ").trim();
export const firstName = (s) => normName(s).replace(/\s*\(tutorial\)$/, "").split(/[\s(]+/)[0] ?? "";
export const shortName = (s) => String(s ?? "").split(/\s*\(/)[0].trim() || String(s ?? "");   // a token's name without "(Tutorial)"
export const signed = (n) => `${Number(n) >= 0 ? "+" : ""}${Number(n)}`;
export const strip = (html) => String(html ?? "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]*>/g, "")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&apos;/g, "'")
  .replace(/&quot;/g, '"').replace(/@\w+\[[^\]]*\]\{([^}]*)\}/g, "$1").replace(/@Condition\[([^\]]*)\]/g, "$1").replace(/\s+/g, " ").trim();

// Hit locations as the DM writes them -> the system's keys.
const LOCS = [["head", "head"], ["left arm", "lArm"], ["right arm", "rArm"], ["body", "body"], ["chest", "body"], ["torso", "body"],
  ["left leg", "lLeg"], ["right leg", "rLeg"], ["roll", "roll"], ["random", "roll"]];
export const LOC_NAMES = { head: "head", lArm: "left arm", rArm: "right arm", body: "body", lLeg: "left leg", rLeg: "right leg" };
export function locationKey(word) {
  const w = lc(word).replace(/^(?:to|in|on|at)\s+/, "").replace(/^the\s+/, "").replace(/\s+(?:hit|location)$/, "");
  return LOCS.find(([k]) => w === k)?.[1] ?? null;
}
// a four-legged creature's sheet (the Up in Arms "quadruped" hit table) keeps the two-legged keys: its arms are front legs
const QUAD_NAMES = { lArm: "front left leg", rArm: "front right leg", lLeg: "back left leg", rLeg: "back right leg" };
const fourLegged = (actor) => actor?.system?.details?.hitLocationTable?.value === "quadruped";
// a vehicle has no body parts: a hit is on the vehicle (#129; its harness, wheels or seats are a called shot's, the DM's)
export const locationName = (key, actor = null) => (actor?.type === "vehicle" ? "vehicle" : fourLegged(actor) ? QUAD_NAMES[key] : null) ?? LOC_NAMES[key] ?? String(key ?? "").replace(/([A-Z])/g, " $1").toLowerCase().trim();

// "> Attack: <NPC token> on <target token>[, <weapon>][, +/-N reason][, free][, charge][, group][, second strike][, extra][, over]
// [, furious assault[, by move]]"
// "group": the shooter does not care whom the shot hits (Shooting into a Group in place of Shooting into Melee, Core p. 162)
// "second strike": Dual Wielder's strike with the secondary hand's weapon after a hit (Core p. 136, #122)
// "furious assault": the extra attack a melee hit gives one who has the talent, for 1 Advantage, or for its Move with "by move"
// (Core p. 138, #179)
// "extra": one more attack this Round that a rule gives it (a trait, Frenzy); code refuses any other second one (#141)
// "called off": the same attack, still waiting for its target's defence, strikes nobody after all (#209)
// "ram": a cart, wagon or coach, or its driver, runs the target down (#131, vehicle-wreck.js)
const GROUP_WORD = /^(?:(?:shoots?\s+)?into\s+(?:the|a)\s+)?(?:group|melee\s+group|crowd)$/i;
const SECOND_WORD = /^(?:(?:a|the|its|his|her|their)\s+)?(?:second\s+strike|dual[\s-]*wield(?:er|ing)?(?:\s+strike)?|off[\s-]*hand\s+strike)$/i;
const FURIOUS_WORD = /^(?:(?:an?|the|its|his|her|their)\s+)?furious(?:\s+(?:assault|attack))?(\s+(?:by|with|for)\s+(?:(?:the|its|his|her|their)\s+)?move)?$/i;
const BY_MOVE = /^(?:(?:paid|pays?|paying)\s+)?(?:by|with|for)\s+(?:(?:the|its|his|her|their)\s+)?move$/i;
const EXTRA_WORD = /^(?:(?:an?|its|one)\s+)?(?:extra|more|additional)(?:\s+(?:attack|action))?$/i;
// "over": the blow goes over or through what stands between them, a fence, bars, a window (#197)
const OVER_WORD = /^(?:reach(?:es|ing)?\s+)?(?:over|through|across)(?:\s+(?:it|the\s+.+|an?\s+.+))?$/i;
const OFF_WORD = /^(?:(?:is|it['’]s|now)\s+)?(?:call(?:ed|s|ing)?\s+(?:it\s+)?off|cancell?ed|withdrawn|stopped)$/i;
const RAM_WORD = /^(?:ram(?:s|ming)?|run(?:s|ning)?\s+(?:\w+\s+)?(?:down|over))(?:\s+(?:it|them))?$/i;
// "> Attack: <NPC token>, Breath on <target token>[, fire]": the attack may stand before the "on" too, and a Ghostly Howl
// has no target at all (#178 Build 2, fight-area.js). Only such an attack ends the name there: "Hans, the Butcher" is one
const FRONT_WORD = /^(?:(?:an?|its|the|his|her|their)\s+)?(?:bites?|tail|tongue|breath|breath(?:es|ing)|vomit(?:s|ing)?|whirlwind)\b/i;
const PARTS = /\s*[,;]\s*(?![^()]*\))/;
export function parseAttackLine(line) {
  const text = String(line ?? "").trim().replace(/\*+/g, "");
  const howl = text.match(/^>\s*Attack\s*:\s*((?:(?!\son\s)[^,;])+?)\s*(?:[,;]\s*|\s+(?=howls\b))((?:(?!\son\s).)*\bhowl(?:s|ing)?\b(?:(?!\son\s).)*)$/i);
  const m = howl ? null : text.match(/^>\s*Attack\s*:\s*(.+?)\s+on\s+(.+)$/i);
  if (!m && !howl) return null;
  const front = howl ? [] : m[1].split(PARTS), at = front.findIndex((p, i) => i > 0 && FRONT_WORD.test(p));
  const who = howl ? howl[1] : at > 0 ? front.slice(0, at).join(", ") : m[1], how = howl ? howl[2].split(PARTS) : at > 0 ? front.slice(at) : [];
  const [target, ...after] = howl ? [""] : m[2].split(PARTS), parts = [...how, ...after];
  const a = { attacker: who.trim(), target: target.trim(), weapon: null, modifier: 0, notes: [], free: false, charge: false, group: false, outnumber: null, second: false, furious: false, byMove: false, extra: false, moving: null, called: null, part: null, ram: false, over: false, off: false };
  if (!a.attacker || !(a.target || howl)) return null;
  for (let p of parts) {
    p = p.replace(/[−–]/g, "-").trim();
    if (!p) continue;
    let mm;
    const odds = outnumberWord(p);   // the DM's word on outnumbering replaces code's count (#85 Build 2)
    if (odds) { a.outnumber = odds; continue; }
    const fury = p.match(FURIOUS_WORD);
    if (fury || BY_MOVE.test(p)) { a.furious ||= !!fury; a.byMove ||= !fury || !!fury[1]; continue; }
    if (OFF_WORD.test(p)) { a.off = true; continue; }
    if (RAM_WORD.test(p)) { a.ram = true; continue; }   // a vehicle driven at someone (#131)
    const veh = vehicleWord(p);      // "moving", "standing still", "called shot at the wheels": a vehicle attacked in melee (#129)
    if (veh) { const both = veh.part && a.part ? [a.part, veh.part].join(", ") : null; Object.assign(a, veh, both ? { part: both } : {}); addModifier(a, veh.called ?? 0); continue; }   // "called shot at the wheels, from behind": both words kept
    if (/^(?:a\s+)?free(?:\s+attack)?$/i.test(p)) a.free = true;
    else if (EXTRA_WORD.test(p)) a.extra = true;
    else if (OVER_WORD.test(p)) a.over = true;
    else if (GROUP_WORD.test(p)) a.group = true;
    else if (SECOND_WORD.test(p)) a.second = true;
    else if (/^charg(?:e|es|ed|ing)$/i.test(p)) a.charge = true;
    else if ((mm = p.match(/^([+-]\s*\d+)\s*(.*)$/))) { addModifier(a, Number(mm[1].replace(/\s/g, ""))); if (mm[2]) a.notes.push(mm[2]); }
    else if (!a.weapon) a.weapon = p.replace(/^(?:with|using)\s+/i, "").replace(/^(?:a|an|the|his|her|its|their)\s+/i, "");
    else a.notes.push(p);
  }
  return a;
}

// "> Damage: <token>, N[, location][, ignores armour | ignores toughness | ignores armour and toughness]"
// "> Damage: <token>, fall of N yards[, landed +S SL][, location]": a fall, which code rolls (fallCount below)
export function parseDamageLine(line) {
  const m = String(line ?? "").trim().replace(/\*+/g, "").match(/^>\s*Damage\s*:\s*(.+)$/i);
  if (!m) return null;
  const parts = m[1].split(/\s*[,;]\s*/).map((s) => s.trim()).filter(Boolean);
  const who = parts.shift();
  const head = String(parts.shift() ?? "");
  const fell = fallAmount(head), n = fell ? null : head.match(/^(\d{1,3})\b/);
  if (!who || (!n && !fell)) return null;
  const d = { who, amount: n ? Number(n[1]) : 0, loc: null, ignore: null, notes: [] };
  if (fell) d.fall = { ...fell, landed: null };
  for (const p of parts) {
    const k = locationKey(p);
    if (k) { d.loc = k; continue; }
    if (/ignor|no\s+armou?r|through\s+armou?r/i.test(p)) {
      const ap = /armou?r|\bap\b/i.test(p), tb = /toughness|\btb\b/i.test(p), all = /\b(?:all|both|everything)\b/i.test(p);
      d.ignore = all || (ap && tb) ? "all" : tb ? "toughness" : "armour";
      continue;
    }
    if (FALL_WORD.test(p)) { d.fall ??= { yards: null, feet: null, landed: null }; continue; }
    const l = d.fall?.yards != null ? landedPart(p) : null;
    if (l) { d.fall.landed = l; continue; }
    d.notes.push(p);
  }
  return d;
}

// ---------------------------------------------------------------- Leaping, and Falling (Core p. 166)
// "When falling, you suffer 1d10 Damage, plus 3 Damage for every yard you fall. Any suffered Damage is reduced by your
// Toughness Bonus, but not any Armour Points you may be wearing." Someone falling on purpose may first take an Average
// (+20) Athletics Test: on a pass the fall counts as 1 yard less, plus 1 yard less per SL, and at 0 or less there is no
// Damage. Catfall (p. 134) gives the same test on any fall. "If more Wounds are suffered from a fall than your Toughness
// Bonus, you also gain the Prone Condition." The DM writes the yards and the landing's SL; code does the sums.
// "fall of 4 yards", "fell 1 yard", "a 3-yard fall", "2 yards", "fall of 12 feet" -> { yards, feet } (whole yards)
const FALL_HEAD = /^(?:a\s+)?(?:(?:fall|falls|fell|falling|fallen|drop|drops|dropped|jump(?:s|ed)?\s+down)\s+(?:of\s+)?)?(\d{1,3})[\s-]*(yards?|yds?|feet|foot|ft)\b/i;
// the words that make a line with a number a fall (never "falling rocks": harm that falls on you is no fall)
const FALL_WORD = /^(?:(?:from\s+)?(?:a|the)\s+)?(?:fall|falling|fell|fall\s+damage|falling\s+damage)$/i;
export function fallAmount(p) {
  const m = String(p ?? "").trim().match(FALL_HEAD);
  if (!m) return null;
  const n = Number(m[1]);
  return /^f/i.test(m[2]) ? { yards: Math.floor(n / 3), feet: n } : { yards: n, feet: null };
}
// "landed +2 SL", "Athletics -1 SL", "Catfall passed", "landed badly" -> { pass, sl }; null for anything else
export function landedPart(p) {
  const s = String(p ?? "").replace(/[−–]/g, "-").trim();
  if (!/^(?:landed|landing|lands|athletics|catfall)\b/i.test(s)) return null;
  const sl = s.match(/([+-])?\s*(\d+)\s*SL\b/i);
  if (/\bfail|\bbad(?:ly)?\b/i.test(s)) return { pass: false, sl: sl ? -Number(sl[2]) : 0 };
  if (sl) return sl[1] === "-" ? { pass: false, sl: -Number(sl[2]) } : { pass: true, sl: Number(sl[2]) };
  return /\b(?:pass(?:ed|es)?|success(?:ful)?|succeed(?:ed|s)?)\b/i.test(s) ? { pass: true, sl: 0 } : null;
}
// -> { yards, less, counted, formula }: formula null when it counts as 0 yards (no Damage)
export function fallCount({ yards, landed } = {}) {
  const y = Math.max(0, Number(yards) || 0);
  const less = landed?.pass ? 1 + Math.max(0, Number(landed.sl) || 0) : 0;
  const counted = Math.max(0, y - less);
  return { yards: y, less, counted, formula: counted > 0 ? `1d10 + ${3 * counted}` : null };
}
export const fallProne = ({ lost, tb, ward = false } = {}) => !ward && Number(lost) > (Number(tb) || 0);

// The fight words a "> Test for <PC>: Attack on <token>, ..." line may carry, one part at a time.
export function fightPart(p) {
  const s = String(p ?? "").replace(/\*+/g, "").trim();
  let m;
  if ((m = s.match(/^defend(?:s|ing)?(?:\s+with)?\s*[:=]?\s*["“]?([^"”]+?)["”]?$/i))) return { defend: m[1].trim() };
  if (/^(?:a\s+)?free(?:\s+attack)?$/i.test(s)) return { free: true };
  if (/^charg(?:e|es|ed|ing)$/i.test(s)) return { charge: true };
  if (EXTRA_WORD.test(s)) return { extra: true };   // one more attack this Round that a rule gives them (#200)
  if (GROUP_WORD.test(s)) return { group: true };
  if ((m = s.match(FURIOUS_WORD))) return { furious: true, ...(m[1] ? { byMove: true } : {}) };   // the extra attack, said in words (#179)
  if (BY_MOVE.test(s)) return { byMove: true };
  const odds = outnumberWord(s);   // "outnumbering 2 to 1", "not outnumbered": the DM's ruling (#85 Build 2)
  if (odds) return { outnumber: odds };
  return vehicleWord(s.replace(/[−–]/g, "-"));   // "moving", "standing still", "called shot at the wheels": a vehicle attacked in melee (#129)
}
// "Attack on Bandit 2" -> { name: "Attack", on: "Bandit 2" }; no "on": { name, on: "" }
export function attackTarget(name) {
  const m = String(name ?? "").trim().match(/^(.+?)\s+(?:on|at|against)\s+(.+)$/i);
  return m ? { name: m[1].trim(), on: m[2].trim() } : { name: String(name ?? "").trim(), on: "" };
}

// The one token a name means: an exact name, else the one name that starts with it. Two of them is none.
export function tokenNamed(tokens, name) {
  const n = normName(name);
  if (!n) return null;
  const all = (tokens ?? []).filter((t) => t && normName(t.name));
  const exact = all.filter((t) => normName(t.name) === n);
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) return null;
  const starts = all.filter((t) => normName(t.name).startsWith(n + " ") || normName(t.name).startsWith(n));
  return starts.length === 1 ? starts[0] : null;
}
