// The guided tutorial's cloud checks (brief project-files/briefs/tutorial-adventure.md, "How to check it worked"; spec #101).
// Pure functions, read by tools/test/tutorial.test.mjs:
//   lintLessons(T, names)      tutorial.json: every lesson has a tip and a signal of a known kind, every settled item has
//                              a must lesson, ids are unique, no player, PC or campaign name, beats known, the plan adds up
//   checkCharacter(c, index)   one ready-made character against the Core Rulebook's creation steps (the BOOK table below,
//                              copied from Core pp. 30-44 and the six careers' first levels) and the compendium's names
//   checkPacked(c)             what they wear and what is in which bag, and the load by the book (bookLoad) under the limit
//   checkSet(chars)            the six together: the set's rules from the brief, section 3
//   lintNote(text, ...)        a story note: the adventure pack's ten headings, its size, a cast call naming real sheets
// Generic: nothing here names a story person or place; the story's own names are only read from its files.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const DIR = path.join(ROOT, "dm-kit", "sandbox", "tutorial");
const lc = (s) => String(s ?? "").trim().toLowerCase();

// ---------- tutorial.json ----------
export function lintLessons(T, names = []) {
  const err = [];
  const kinds = new Set(T.signalKinds ?? []);
  const beats = new Set((T.beats ?? []).map((b) => b.id));
  const ids = new Set();
  const plan = (T.beats ?? []).reduce((n, b) => n + Number(b.minutes ?? 0), 0);
  if (plan !== Number(T.plan)) err.push(`the beats' minutes add up to ${plan}, the plan says ${T.plan}`);
  for (const l of T.lessons ?? []) {
    const at = `lesson ${l.id ?? "?"}`;
    if (!/^[a-z][a-z-]*$/.test(l.id ?? "")) err.push(`${at}: id must be lower case letters and dashes`);
    if (ids.has(l.id)) err.push(`${at}: id used twice`);
    ids.add(l.id);
    if (!["player", "host"].includes(l.track)) err.push(`${at}: track must be player or host`);
    if (!["player", "table"].includes(l.per)) err.push(`${at}: per must be player or table`);
    if (l.track === "host" && !l.id.startsWith("host-")) err.push(`${at}: a host lesson's id starts host-`);
    if (!l.tip || typeof l.tip !== "string") err.push(`${at}: no tip`);
    if (!l.teaches || String(l.teaches).length > 140) err.push(`${at}: teaches is missing or over 140 characters`);
    if (!l.page) err.push(`${at}: no page`);
    if (!beats.has(l.beat)) err.push(`${at}: beat "${l.beat}" is not one of the beats`);
    if (typeof l.must !== "boolean") err.push(`${at}: must is true or false`);
    if (!l.signal || !kinds.has(l.signal.kind)) err.push(`${at}: signal kind "${l.signal?.kind}" is not a known kind`);
  }
  for (const s of T.settled ?? []) {
    if (!s.lessons?.length) err.push(`settled "${s.item}": no lesson`);
    for (const id of s.lessons ?? []) {
      const l = (T.lessons ?? []).find((x) => x.id === id);
      if (!l) err.push(`settled "${s.item}": no lesson ${id}`);
      else if (!l.must) err.push(`settled "${s.item}": lesson ${id} is not marked must`);
    }
  }
  const text = JSON.stringify(T).toLowerCase();
  for (const n of names) if (n && new RegExp(`\\b${lc(n).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(text)) err.push(`names "${n}" (a player, PC or campaign name)`);
  return err;
}

// The tips (Build 2's tips.json): every lesson's tip is there, each under 400 characters. Until the file exists, nothing.
export function lintTips(T, tips) {
  if (!tips) return [];
  const err = [];
  const byId = new Map((tips.tips ?? []).map((t) => [t.id, t]));
  for (const l of T.lessons ?? []) {
    const t = byId.get(l.tip);
    if (!t) err.push(`lesson ${l.id}: tip "${l.tip}" is not in tips.json`);
    else if (String(t.text ?? "").length >= 400) err.push(`tip ${t.id}: ${String(t.text).length} characters (under 400)`);
  }
  return err;
}

// ---------- the Core Rulebook's character creation, for the six (Core pp. 30-44, the careers' first levels) ----------
const CH = ["ws", "bs", "s", "t", "i", "ag", "dex", "int", "wp", "fel"];
export const BOOK = {
  species: {
    Human: { base: [20, 20, 20, 20, 20, 20, 20, 20, 20, 20], fate: 2, resilience: 1, extra: 3, move: 4,
      skills: ["Animal Care", "Charm", "Cool", "Evaluate", "Gossip", "Haggle", "Language (Bretonnian)", "Language (Wastelander)", "Leadership", "Lore (Reikland)", "Melee (Basic)", "Ranged (Bow)"],
      talents: [["Doomed"], ["Savvy", "Suave"]], random: 3 },
    Dwarf: { base: [30, 20, 20, 30, 20, 10, 30, 20, 40, 10], fate: 0, resilience: 2, extra: 2, move: 3,
      skills: ["Consume Alcohol", "Cool", "Endurance", "Entertain (Storytelling)", "Evaluate", "Intimidate", "Language (Khazalid)", "Lore (Dwarfs)", "Lore (Geology)", "Lore (Metallurgy)", "Melee (Basic)", "Trade (*)"],
      talents: [["Magic Resistance"], ["Night Vision"], ["Read/Write", "Relentless"], ["Resolute", "Strong-minded"], ["Sturdy"]], random: 0 },
    Halfling: { base: [10, 30, 10, 20, 20, 20, 30, 20, 30, 30], fate: 0, resilience: 2, extra: 3, move: 3,
      skills: ["Charm", "Consume Alcohol", "Dodge", "Gamble", "Haggle", "Intuition", "Language (Mootish)", "Lore (Reikland)", "Perception", "Sleight of Hand", "Stealth (*)", "Trade (Cook)"],
      talents: [["Acute Sense (Taste)"], ["Night Vision"], ["Resistance (Chaos)"], ["Small"]], random: 2 },
    "Wood Elf": { base: [30, 30, 20, 20, 40, 30, 30, 30, 30, 20], fate: 0, resilience: 0, extra: 2, move: 5,
      skills: ["Athletics", "Climb", "Endurance", "Entertain (Singing)", "Intimidate", "Language (Elthárin)", "Melee (Basic)", "Outdoor Survival", "Perception", "Ranged (Bow)", "Stealth (Rural)", "Track"],
      talents: [["Acute Sense (Sight)"], ["Hardy", "Second Sight"], ["Night Vision"], ["Read/Write", "Very Resilient"], ["Rover"]], random: 0 },
  },
  // the Random Talent table (Core p. 36): the top of each band
  randomTalents: [[3, "Acute Sense"], [6, "Ambidextrous"], [9, "Animal Affinity"], [12, "Artistic"], [15, "Attractive"], [18, "Coolheaded"],
    [21, "Craftsman"], [24, "Flee!"], [28, "Hardy"], [31, "Lightning Reflexes"], [34, "Linguistics"], [38, "Luck"], [41, "Marksman"],
    [44, "Mimic"], [47, "Night Vision"], [50, "Nimble Fingered"], [52, "Noble Blood"], [55, "Orientation"], [58, "Perfect Pitch"],
    [62, "Pure Soul"], [65, "Read/Write"], [68, "Resistance"], [71, "Savvy"], [74, "Sharp"], [78, "Sixth Sense"], [81, "Strong Legs"],
    [84, "Sturdy"], [87, "Suave"], [91, "Super Numerate"], [94, "Very Resilient"], [97, "Very Strong"], [100, "Warrior Born"]],
  // class trappings (Core p. 37)
  classes: {
    Academics: ["Clothing", "Dagger", "Pouch", "Sling Bag", "Writing Kit", "Parchment (1d10 sheets)"],
    Peasants: ["Cloak", "Clothing", "Dagger", "Pouch", "Sling Bag", "Rations (1 day)"],
    Rangers: ["Cloak", "Clothing", "Dagger", "Pouch", "Backpack", "Tinderbox", "Blanket", "Rations (1 day)"],
    Rogues: ["Clothing", "Dagger", "Pouch", "Sling Bag", "Candle", "Candle", "Matches (1d10)", "Hood"],
    Warriors: ["Clothing", "Hand Weapon", "Dagger", "Pouch"],
  },
  // the first level of each career (Core ch. 3): its class, its three Characteristics, eight skills, four talents, trappings, Status
  careers: {
    Recruit: { career: "Soldier", class: "Warriors", status: "Silver 1", chars: ["ws", "t", "wp"],
      skills: ["Athletics", "Climb", "Cool", "Dodge", "Endurance", "Language (Battle Tongue)", "Melee (Basic)", "Play (*)"],
      talents: ["Diceman", "Marksman", "Strong Back", "Warrior Born"], trappings: ["Dagger", "Leather Breastplate", "Uniform"] },
    Vagabond: { career: "Pedlar", class: "Rangers", status: "Brass 1", chars: ["t", "dex", "wp"],
      skills: ["Charm", "Endurance", "Entertain (Storytelling)", "Gossip", "Haggle", "Intuition", "Outdoor Survival", "Stealth (*)"],
      talents: ["Fisherman", "Flee!", "Rover", "Tinker"], trappings: ["Backpack", "Bedroll", "Goods worth 2d10 Brass", "Tent"] },
    "Physician's Apprentice": { career: "Physician", class: "Academics", status: "Brass 4", chars: ["dex", "int", "wp"],
      skills: ["Bribery", "Cool", "Drive", "Endurance", "Gossip", "Heal", "Perception", "Sleight of Hand"],
      talents: ["Bookish", "Field Dressing", "Read/Write", "Strike to Stun"], trappings: ["Bandages", "Healing Draught"] },
    Prowler: { career: "Thief", class: "Rogues", status: "Brass 1", chars: ["i", "ag", "wp"],
      skills: ["Athletics", "Climb", "Cool", "Dodge", "Endurance", "Intuition", "Perception", "Stealth (Urban)"],
      talents: ["Alley Cat", "Criminal", "Flee!", "Strike to Stun"], trappings: ["Crowbar", "Leather Jerkin", "Sack"] },
    Prospector: { career: "Miner", class: "Peasants", status: "Brass 2", chars: ["s", "t", "wp"],
      skills: ["Cool", "Endurance", "Intuition", "Lore (Local)", "Melee (Two-Handed)", "Outdoor Survival", "Perception", "Swim"],
      talents: ["Rover", "Strider (Rocky)", "Sturdy", "Tenacious"], trappings: ["Charcoal Stick", "Crude Map", "Pan", "Spade"] },
    Trapper: { career: "Hunter", class: "Peasants", status: "Brass 2", chars: ["s", "t", "dex"],
      skills: ["Charm Animal", "Climb", "Endurance", "Lore (Beasts)", "Outdoor Survival", "Perception", "Ranged (Sling)", "Set Trap"],
      talents: ["Hardy", "Rover", "Strider (*)", "Trapper"], trappings: ["Selection of Animal Traps", "Hand Weapon", "Sling with 10 Stone Bullets", "Sturdy Boots and Cloak"] },
  },
  // talents that give spells or prayers (Core ch. 4): none of the six may have one
  magic: ["Arcane Magic", "Petty Magic", "Bless", "Invoke", "Witch!", "Chaos Magic", "Instinctive Diction", "Aethyric Attunement"],
  // XP for the next skill Advance, by the Advances already taken (Core p. 48)
  skillCost: (n) => (n <= 5 ? 10 : n <= 10 ? 15 : n <= 15 ? 20 : 30),
};
// "Stealth (*)" matches any Stealth; "Strider (*)" any Strider
const fits = (name, pattern) => (pattern.endsWith("(*)") ? name.startsWith(pattern.slice(0, -3)) : name === pattern);
const fitsAny = (name, list) => list.some((p) => fits(name, p));
const randomTalent = (roll) => BOOK.randomTalents.find(([top]) => roll <= top)?.[1];
const baseName = (t) => String(t).replace(/\s*\(.*\)\s*$/, "");

// index: the compendium index's wfrp4e-core.items entries ({n, t}); the items' "from" names must be there
export function checkCharacter(c, index = null) {
  const err = [];
  const at = c.name ?? c.key;
  const sp = BOOK.species[c.species];
  const lv = BOOK.careers[c.level];
  if (!sp) return [`${at}: no species "${c.species}" in the book table`];
  if (!lv) return [`${at}: no career level "${c.level}" in the book table`];
  if (lv.career !== c.career) err.push(`${at}: ${c.level} is a ${lv.career} level, not ${c.career}`);
  if (lv.class !== c.class) err.push(`${at}: a ${c.career} is ${lv.class}, not ${c.class}`);
  if (lv.status !== c.status) err.push(`${at}: Status is ${lv.status}, not ${c.status}`);
  // characteristics: 2d10 each, rearranged (p. 33 step 2), + the species' base; each inside the species' range
  const dice = c.rolls?.dice ?? [];
  if (dice.length !== 10 || dice.some((r) => r.length !== 2 || r.some((d) => !(d >= 1 && d <= 10)))) err.push(`${at}: ten 2d10 rolls`);
  const rolled = dice.map(([a, b]) => a + b).sort((p, q) => p - q);
  const used = CH.map((k) => c.rolls?.assigned?.[k]).sort((p, q) => p - q);
  if (JSON.stringify(rolled) !== JSON.stringify(used)) err.push(`${at}: the assigned rolls are not the rolls made`);
  CH.forEach((k, i) => {
    const v = c.characteristics?.[k];
    if (v !== sp.base[i] + c.rolls?.assigned?.[k]) err.push(`${at}: ${k} ${v} is not ${sp.base[i]} + ${c.rolls?.assigned?.[k]}`);
    if (!(v >= sp.base[i] + 2 && v <= sp.base[i] + 20)) err.push(`${at}: ${k} ${v} outside the species' range`);
  });
  // 5 Advances among the level's three Characteristics (p. 35)
  const adv = c.advances ?? {};
  if (Object.values(adv).reduce((n, v) => n + v, 0) !== 5) err.push(`${at}: Characteristic Advances must total 5`);
  for (const k of Object.keys(adv)) if (!lv.chars.includes(k)) err.push(`${at}: an Advance in ${k}, not one of ${lv.chars.join(", ")}`);
  // species skills: 3 at +5, 3 at +3, from the species' list (p. 35)
  const s5 = c.speciesSkills?.plus5 ?? [], s3 = c.speciesSkills?.plus3 ?? [];
  if (s5.length !== 3 || s3.length !== 3 || new Set([...s5, ...s3]).size !== 6) err.push(`${at}: species skills must be 3 at +5 and 3 at +3, all different`);
  for (const s of [...s5, ...s3]) if (!fitsAny(s, sp.skills)) err.push(`${at}: ${s} is not a ${c.species} species skill`);
  // career skills: the level's eight, 40 Advances, none over 10 (p. 36)
  const cs = c.careerSkills ?? {};
  if (Object.keys(cs).length !== 8) err.push(`${at}: career skills must be the level's eight`);
  for (const s of Object.keys(cs)) if (!fitsAny(s, lv.skills)) err.push(`${at}: ${s} is not a ${c.level} skill`);
  if (Object.values(cs).reduce((n, v) => n + v, 0) !== 40) err.push(`${at}: career skill Advances must total 40`);
  if (Object.values(cs).some((v) => v < 0 || v > 10)) err.push(`${at}: a career skill with more than 10 Advances`);
  // XP: +25 for rearranging (p. 33), spent only on career skills at the book's costs (p. 48), never more than earned
  const pre = {};
  for (const s of s5) pre[s] = (pre[s] ?? 0) + 5;
  for (const s of s3) pre[s] = (pre[s] ?? 0) + 3;
  for (const [s, n] of Object.entries(cs)) pre[s] = (pre[s] ?? 0) + n;
  if (c.xp?.total !== 25) err.push(`${at}: the XP for rearranging is 25`);
  let spent = 0;
  for (const x of c.xp?.on ?? []) {
    if (!(x.skill in cs)) err.push(`${at}: XP spent on ${x.skill}, not a career skill`);
    if (x.from !== (pre[x.skill] ?? 0) || x.to !== x.from + 1) err.push(`${at}: XP on ${x.skill} from ${x.from}, but it had ${pre[x.skill] ?? 0}`);
    if (x.xp !== BOOK.skillCost(x.from)) err.push(`${at}: ${x.skill} ${x.from} -> ${x.to} costs ${BOOK.skillCost(x.from)} XP`);
    pre[x.skill] = x.to;
    spent += x.xp;
  }
  if (spent !== c.xp?.spent || spent > (c.xp?.total ?? 0)) err.push(`${at}: XP spent ${spent}, the sheet says ${c.xp?.spent} of ${c.xp?.total}`);
  for (const [s, n] of Object.entries(pre)) if ((c.skills?.[s] ?? 0) !== n) err.push(`${at}: ${s} should have ${n} Advances, the sheet has ${c.skills?.[s] ?? 0}`);
  for (const s of Object.keys(c.skills ?? {})) if (!(s in pre)) err.push(`${at}: ${s} has Advances from no step`);
  // talents: the species' (one of each choice), the random ones as rolled, one career talent (p. 36)
  if (sp.talents.length !== (c.speciesTalents ?? []).length) err.push(`${at}: ${sp.talents.length} species talents, one from each choice`);
  sp.talents.forEach((choice, i) => { if (!choice.includes(c.speciesTalents?.[i])) err.push(`${at}: species talent ${i + 1} must be ${choice.join(" or ")}`); });
  const kept = (c.randomTalents ?? []).filter((r) => !r.rerolled);
  if (kept.length !== sp.random) err.push(`${at}: ${sp.random} random talents, ${kept.length} kept`);
  for (const r of c.randomTalents ?? []) if (randomTalent(r.roll) !== baseName(r.talent)) err.push(`${at}: a roll of ${r.roll} is ${randomTalent(r.roll)}, not ${r.talent}`);
  if (!fitsAny(c.careerTalent, lv.talents)) err.push(`${at}: ${c.careerTalent} is not a ${c.level} talent`);
  const want = [...c.speciesTalents, ...kept.map((r) => r.talent), c.careerTalent];
  const have = c.talents ?? [];
  if (have.length !== want.length || want.some((t, i) => baseName(t) !== baseName(have[i]))) err.push(`${at}: talents ${have.join(", ")} are not the steps' ${want.join(", ")}`);
  if (have.some((t) => t.includes("any one"))) err.push(`${at}: a talent still says "any one": choose it`);
  if (have.some((t) => BOOK.magic.includes(baseName(t)))) err.push(`${at}: a talent that gives spells or prayers`);
  // Fate and Resilience: the base plus the Extra Points (p. 34)
  if (c.fate < sp.fate || c.resilience < sp.resilience || c.fate + c.resilience !== sp.fate + sp.resilience + sp.extra)
    err.push(`${at}: Fate ${c.fate} and Resilience ${c.resilience} must be the base ${sp.fate} and ${sp.resilience} plus ${sp.extra} Extra Points`);
  if (!c.motivation) err.push(`${at}: no Motivation`);
  // trappings: the class's and the level's, all of them (p. 37)
  const cl = BOOK.classes[c.class] ?? [];
  if (JSON.stringify(c.classTrappings) !== JSON.stringify(cl)) err.push(`${at}: class trappings are the book's ${cl.join(", ")}`);
  if (JSON.stringify(c.careerTrappings) !== JSON.stringify(lv.trappings)) err.push(`${at}: career trappings are the book's ${lv.trappings.join(", ")}`);
  // money: 2d10 brass a Standing, or 1d10 silver a Standing (p. 37)
  const [tier, standing] = lv.status.split(" ");
  const m = c.money ?? {};
  const dn = tier === "Brass" ? 2 * Number(standing) : Number(standing);
  if ((m.rolls ?? []).length !== dn || (m.rolls ?? []).some((d) => !(d >= 1 && d <= 10))) err.push(`${at}: starting money is ${dn}d10`);
  const sum = (m.rolls ?? []).reduce((n, v) => n + v, 0);
  if ((tier === "Brass" ? m.brass : m.silver) !== sum) err.push(`${at}: starting money ${tier === "Brass" ? m.brass : m.silver} is not its dice, ${sum}`);
  const coin = (c.items ?? []).find((x) => x.from === (tier === "Brass" ? "Brass Penny" : "Silver Shilling"));
  if (coin?.qty !== sum) err.push(`${at}: the coin on the sheet is not the money rolled`);
  // the items: each a compendium entry by its exact name, or a plain trapping that says why
  for (const x of c.items ?? []) {
    if (x.from === null) { if (!x.why) err.push(`${at}: plain trapping "${x.name}" with no why`); continue; }
    if (index && !index.some((e) => e.n === x.from)) err.push(`${at}: "${x.from}" is not in wfrp4e-core.items`);
    if (!(x.qty >= 1)) err.push(`${at}: "${x.name}" quantity`);
  }
  if (index) {
    for (const s of Object.keys(c.skills ?? {})) {
      const from = index.some((e) => e.n === s && e.t === "skill") ? s : `${s.replace(/\s*\(.*\)$/, "")} ()`;
      if (!index.some((e) => e.n === from && e.t === "skill")) err.push(`${at}: skill ${s} not in wfrp4e-core.items`);
    }
    for (const t of have) if (!index.some((e) => e.n === baseName(t) && e.t === "talent")) err.push(`${at}: talent ${t} not in wfrp4e-core.items`);
    if (!index.some((e) => e.n === c.level && e.t === "career")) err.push(`${at}: career ${c.level} not in wfrp4e-core.items`);
  }
  for (const k of ["token", "portrait"]) if (!/^modules\/wfrp4e-core\//.test(c[k] ?? "")) err.push(`${at}: ${k} is not wfrp4e-core's art (the art rule)`);
  if (!c.good) err.push(`${at}: no line on what they are good at`);
  return err;
}

// What each thing weighs and each bag holds (Core pp. 294-308), and what can be worn
const ENC = { Cloak: 1, Clothing: 1, Uniform: 1, Boots: 1, "Hand Weapon": 1, Dagger: 0, Pouch: 0, "Boiled Leather Breastplate": 2, "Leather Jerkin": 1,
  Backpack: 2, "Sling Bag": 1, Sack: 2, Bedroll: 1, Blanket: 0, Tent: 2, Tinderbox: 0, "Rations, 1 day": 0, "Pedlar's goods": 0, "Writing Kit": 0,
  "Parchment/sheet": 0, Bandage: 0, "Healing Draught": 0, Candle: 0, Match: 0, Hood: 0, Crowbar: 1, "Charcoal stick": 0, Map: 0, Pan: 1, Spade: 2,
  "Animal Trap": 1, Sling: 0, "Stone Bullet": 0 };
const HOLDS = { Backpack: 4, "Sling Bag": 2, Sack: 4, Pouch: 1 };
const WORN = ["Cloak", "Clothing", "Uniform", "Boots", "Boiled Leather Breastplate", "Leather Jerkin", "Hood", "Backpack", "Sling Bag"];
const AT_HAND = ["Hand Weapon", "Dagger", "Sling", "Stone Bullet"];
const COINS = ["Brass Penny", "Silver Shilling", "Gold Crown"];   // 200 of them weigh 1
const weightOf = (x) => ENC[x.from ?? x.name];

// the load by the book: one of a thing worn counts one less (p. 293), what is in a bag does not count (p. 301); no coins
export const bookLoad = (c) => (c.items ?? []).filter((x) => !x.in && !COINS.includes(x.from))
  .reduce((n, x) => n + weightOf(x) * Number(x.qty ?? 1) - (x.worn && weightOf(x) ? 1 : 0), 0);

// a character's bags: "worn" and "in" on an item of characters.json, set on the sheet by sandbox.js packMaster
export function checkPacked(c) {
  const err = [], at = c.name;
  for (const x of c.items ?? []) {
    if (!COINS.includes(x.from) && weightOf(x) === undefined) err.push(`${at}: no weight known for "${x.name}" (add the book's to ENC)`);
    if (x.worn && !WORN.includes(x.from)) err.push(`${at}: a ${x.name} is not worn`);
    if (!x.in) continue;
    if (!c.items.some((b) => b.name === x.in && HOLDS[b.from])) err.push(`${at}: no ${x.in} to put the ${x.name} in`);
    if (AT_HAND.includes(x.from)) err.push(`${at}: a ${x.name} is packed away`);
    if (HOLDS[x.from]) err.push(`${at}: a bag in a bag (${x.name})`);
  }
  for (const b of (c.items ?? []).filter((x) => HOLDS[x.from])) {
    const held = c.items.filter((x) => x.in === b.name).reduce((n, x) => n + weightOf(x) * Number(x.qty ?? 1), 0);
    if (held > HOLDS[b.from]) err.push(`${at}: the ${b.name} holds ${held} of ${HOLDS[b.from]}`);
  }
  const bonus = (k) => Math.floor((Number(c.characteristics?.[k] ?? 0) + Number(c.advances?.[k] ?? 0)) / 10);
  const limit = bonus("s") + bonus("t") + 2 * (c.talents ?? []).filter((t) => t === "Sturdy").length;   // Core pp. 146, 293
  if (bookLoad(c) > limit) err.push(`${at}: carries ${bookLoad(c)} of ${limit}`);
  return err;
}

// the set's rules (brief, section 3)
export function checkSet(list) {
  const err = [];
  if (list.length !== 6) err.push(`six characters, not ${list.length}`);
  const has = (c, t) => (c.talents ?? []).some((x) => baseName(x) === t);
  const noNV = list.filter((c) => !has(c, "Night Vision")).length;
  if (noNV !== 3) err.push(`three of the six without Night Vision, not ${noNV}`);
  if (!list.some((c) => (c.skills?.Haggle ?? 0) > 0)) err.push("nobody with Haggle");
  const WEAPONS = ["Dagger", "Hand Weapon", "Sling"];
  if (!list.some((c) => c.items.some((x) => x.from === "Sling") && c.items.some((x) => x.from === "Stone Bullet" && x.qty >= 1))) err.push("nobody with a ranged weapon and its ammunition");
  for (const c of list) if (!c.items.some((x) => x.from === "Dagger" || x.from === "Hand Weapon")) err.push(`${c.name}: no melee weapon`);
  for (const c of list) if (c.items.some((x) => /lantern/i.test(x.name))) err.push(`${c.name}: starts with a lantern`);
  void WEAPONS;
  const keys = new Set(list.map((c) => c.key)), names = new Set(list.map((c) => c.name.split(/\s+/)[0].toLowerCase()));
  if (keys.size !== list.length || names.size !== list.length) err.push("two characters share a key or a first name");
  return err;
}

// ---------- story notes (the adventure pack's scene notes shape: dm-kit/adventures/README.md) ----------
export const HEADINGS = ["What is here", "Who is here at the start", "Put them in", "What happens", "Tests the book names",
  "What can be found", "Handouts", "Fights", "Ways on", "Gaps here"];
export function lintNote(file, text, { beats = [], sheets = () => true, cards = new Set(), handouts = new Set() } = {}) {
  const err = [];
  const at = path.basename(file);
  if (Buffer.byteLength(text, "utf8") > 4096) err.push(`${at}: ${Buffer.byteLength(text, "utf8")} bytes, over 4 KB`);
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!m) return [...err, `${at}: no head`];
  const head = Object.fromEntries(m[1].split("\n").map((l) => /^(\w+):\s*(.*)$/.exec(l)).filter(Boolean).map((x) => [x[1], x[2]]));
  if (!beats.includes(head.beat)) err.push(`${at}: beat "${head.beat}" is not one of tutorial.json's`);
  for (const k of ["beat", "place", "map", "mood"]) if (!(k in head)) err.push(`${at}: head has no ${k}`);
  const heads = [...text.slice(m[0].length).matchAll(/^## (.+)$/gm)].map((x) => x[1].trim());
  if (JSON.stringify(heads) !== JSON.stringify(HEADINGS)) err.push(`${at}: the ten headings, in order (has: ${heads.join(" | ")})`);
  const put = /## Put them in\n([\s\S]*?)(?=\n## |$(?![\s\S]))/.exec(text)?.[1] ?? "";
  const json = /```json\n([\s\S]*?)\n```/.exec(put)?.[1];
  if (json) {
    let call = null;
    try { call = JSON.parse(json); } catch (e) { err.push(`${at}: the cast call is not JSON: ${e.message}`); }
    for (const w of call?.who ?? []) {
      if (!sheets(w.name)) err.push(`${at}: cast names "${w.name}", not a Core bestiary sheet`);
      if (w.card && !cards.has(w.card)) err.push(`${at}: cast card "${w.card}" is not in npcs/`);
      if (w.hidden === false && !w.as && !w.label && !w.known) err.push(`${at}: "${w.name}" placed in view with no as or label`);
    }
  } else if (!/^\s*None\.\s*$/.test(put)) err.push(`${at}: "Put them in" is one json cast call or None.`);
  for (const id of [...text.matchAll(/`handout ([a-z0-9-]+)`/g)].map((x) => x[1])) if (!handouts.has(id)) err.push(`${at}: handout ${id} is not in handouts/`);
  return err;
}

export function readJson(p) { return JSON.parse(readFileSync(p, "utf8")); }
export function coreIndex() {
  const p = path.join(ROOT, "tools", "adventure", "compendium-index.json");
  if (!existsSync(p)) return null;
  const d = readJson(p);
  return { items: d.packs?.["wfrp4e-core.items"]?.entries ?? [], actors: d.packs?.["wfrp4e-core.actors"]?.entries ?? [] };
}
