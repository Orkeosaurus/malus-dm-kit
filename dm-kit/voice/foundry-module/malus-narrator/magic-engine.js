// Malus Narrator: magic and prayers, the pure part (issue #93 Build 1, brief project-files/briefs/magic-and-prayers.md).
// No Foundry here: the DM's three lines read, a sheet's spell found, the armour penalty (Winds of Magic), an NPC's
// overcast spend by the Winds of Magic table, an NPC's boon on a Critical Casting, which miscast table a card names,
// whether a touch needs its Opposed Test, how a scripted effect asks its target for a test, and the one answer the DM
// gets. magic.js does what these say in Foundry. Test: tools/test/magic-engine.test.mjs.
// Campaign-neutral: no caster, spell, lore, god or place is named here.

const lc = (s) => String(s ?? "").trim().toLowerCase();
const signed = (n) => `${Number(n) >= 0 ? "+" : ""}${Number(n)}`;
export const normName = (s) => lc(s).replace(/[*_`"“”]/g, "").replace(/[’]/g, "'").replace(/^the\s+/, "").replace(/\s+/g, " ").trim();
export const listWords = (names) => {
  const a = [...(names ?? [])].filter(Boolean);
  return a.length <= 1 ? (a[0] ?? "") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`;
};

export const TAG = "[Magic, from the DM Helper. Rolled and applied by code: do not roll or apply any of it again.]";
export const KINDS = { cast: "Cast", channel: "Channel", pray: "Pray" };
export const refusedLine = (what, why) => `${TAG} "${what}" did nothing: ${why}`;

// ---------------------------------------------------------------- the three lines
// "> Cast: <caster>, <spell>[ on <target>[ and <target>]][, +/-N reason][, +/-N SL reason][, overcast <columns>]
//          [, boon <name>][, willing | unwilling]"
// "> Channel: <caster>, <spell>[, +/-N reason]"       "> Pray: <caster>, <prayer>[ on <targets>][, +/-N reason]"
// The spell's name is found on the sheet later (splitHead), since a name may hold " on " itself.
export const COLUMNS = { range: "range", ranges: "range", target: "target", targets: "target", duration: "duration", time: "duration",
  damage: "damage", area: "target", aoe: "target", "area of effect": "target", other: "other", extra: "other" };
export const BOONS = { "critical wound": "wound", "critical cast": "wound", wound: "wound", critical: "wound",
  "total power": "power", power: "power", "unstoppable force": "unstoppable", unstoppable: "unstoppable" };
const columnsIn = (words) => {
  const out = [];
  for (const w of String(words ?? "").split(/\s*(?:,|&|\band\b|\bthen\b)\s*/i).map((x) => lc(x).replace(/^the\s+/, "")).filter(Boolean)) {
    if (!(w in COLUMNS)) return null;
    out.push(COLUMNS[w]);
  }
  return out;
};
export function parseMagicLine(line) {
  const m = String(line ?? "").trim().replace(/\*+/g, "").match(/^>\s*(Cast|Channel|Pray)\s*:\s*(.+)$/i);
  if (!m) return null;
  const kind = lc(m[1]);
  const parts = m[2].split(/\s*[,;]\s*(?![^()]*\))/).map((p) => p.replace(/[−–]/g, "-").trim()).filter(Boolean);
  const caster = parts.shift() ?? "", head = parts.shift() ?? "";
  if (!caster || !head) return { kind, error: `write it as "> ${KINDS[kind]}: <caster>, <${kind === "pray" ? "prayer" : "spell"}>${kind === "channel" ? "" : " on <target>"}"` };
  const a = { kind, caster, head, more: [], modifier: 0, sl: 0, notes: [], overcast: null, boon: null, willing: null };
  let open = true, casting = false;   // open: parts straight after the head may be more targets; casting: an overcast list runs on
  for (const p of parts) {
    let mm;
    if ((mm = p.match(/^overcasts?\b:?\s*(.*)$/i))) {
      const cols = columnsIn(mm[1]);
      if (cols === null) { a.error = `"${p}": the overcast columns are range, targets, duration, damage, area and other`; return a; }
      a.overcast = [...(a.overcast ?? []), ...cols]; casting = true; open = false; continue;
    }
    if (casting) { const cols = columnsIn(p); if (cols?.length) { a.overcast.push(...cols); continue; } }
    casting = false;
    if ((mm = p.match(/^boon\b:?\s*(.+)$/i))) {
      const b = BOONS[lc(mm[1]).replace(/^the\s+/, "")];
      if (!b) { a.error = `"${p}": the boons are Critical Wound, Total Power and Unstoppable Force`; return a; }
      a.boon = b; open = false; continue;
    }
    if (/^(?:un)?willing$/i.test(p)) { a.willing = !/^un/i.test(p); open = false; continue; }
    if ((mm = p.match(/^([+-]\s*\d+)\s*SL\b\s*(.*)$/i))) { a.sl += Number(mm[1].replace(/\s/g, "")); if (mm[2]) a.notes.push(mm[2]); open = false; continue; }
    if ((mm = p.match(/^([+-]\s*\d+)\s*(.*)$/))) { a.modifier += Number(mm[1].replace(/\s/g, "")); if (mm[2]) a.notes.push(mm[2]); open = false; continue; }
    if (open) a.more.push(p); else a.notes.push(p);
  }
  if (a.overcast) a.overcast = [...new Set(a.overcast)];   // each column once
  if (kind !== "cast" && (a.overcast || a.boon)) a.error = `overcast and boon belong to "> Cast:" (a prayer's extras are its own text)`;
  return a;
}

// "Blast on Miri and Gundrik" against the names on the sheet: the whole head first, then each " on " (the longest name first; an exact
// name before a shortened one), so a name with " on " in it is still found. -> {name, targets: [..]} or null (no such spell: name is the words before " on ")
export const targetsIn = (s) => String(s ?? "").split(/\s*(?:,|&|\band\b)\s*/i).map((x) => x.replace(/^(?:the|at|to)\s+/i, "").trim()).filter(Boolean);
export function findOnSheet(names, want, { exact = false } = {}) {
  const w = normName(want), all = [...(names ?? [])];
  if (!w) return null;
  const same = all.filter((n) => normName(n) === w);
  if (same.length || exact) return same[0] ?? null;
  const starts = all.filter((n) => normName(n).startsWith(w));
  return starts.length === 1 ? starts[0] : null;
}
export function splitHead(head, names) {
  const h = String(head ?? "").trim();
  const cuts = [h.length], re = /\s+on\s+/gi;
  let m;
  while ((m = re.exec(h))) cuts.push(m.index);
  const ends = Object.fromEntries([...h.matchAll(/\s+on\s+/gi)].map((x) => [x.index, x.index + x[0].length]));
  const order = [cuts[0], ...cuts.slice(1).reverse()];   // whole, then the longest name first
  for (const exact of [true, false]) {
    for (const c of order) {
      const name = findOnSheet(names, h.slice(0, c), { exact });
      if (name) return { name, targets: c === h.length ? [] : targetsIn(h.slice(ends[c])) };
    }
  }
  return { name: null, asked: cuts.length > 1 ? h.slice(0, cuts[1]) : h, targets: [] };
}

// ---------------------------------------------------------------- the armour penalty (Winds of Magic)
// "-1 SL to Casting and Channelling for each Armour Point on your most armoured location"; a wizard of Metal ignores
// metal armour, one of Beasts leather. locations: [{loc, layers: [{value, type}]}] as the sheet has them, where type
// is the system's armour type (softLeather, boiledLeather, mail, plate, other); worn armour only (no shield, no hide).
export const METAL = new Set(["mail", "plate"]);
export const LEATHER = new Set(["softleather", "boiledleather", "leather"]);
export function armourPenalty({ locations = [], lores = [] } = {}) {
  const ls = [...lores].map(lc);
  const metal = ls.some((l) => /\bmetal\b|\bchamon\b/.test(l)), beasts = ls.some((l) => /\bbeasts?\b|\bghur\b/.test(l));
  let worst = { ap: 0, loc: null }, ignored = 0;
  for (const L of locations) {
    let ap = 0, ign = 0;
    for (const y of L.layers ?? []) {
      const v = Number(y.value) || 0, t = lc(y.type);
      if ((metal && METAL.has(t)) || (beasts && LEATHER.has(t))) ign += v; else ap += v;
    }
    if (ap > worst.ap) worst = { ap, loc: L.loc };
    ignored = Math.max(ignored, ign);
  }
  const why = ignored ? ` (${[metal ? "metal" : null, beasts ? "leather" : null].filter(Boolean).join(" and ")} armour does not count for this caster)` : "";
  return { sl: -worst.ap, loc: worst.loc, ignored, note: worst.ap ? `${signed(-worst.ap)} SL for armour (${worst.ap} Armour Point${worst.ap === 1 ? "" : "s"} on the ${worst.loc ?? "body"}${why})`
    : ignored ? `no armour penalty${why}` : "" };
}

// ---------------------------------------------------------------- an NPC's overcast spend (Winds of Magic table)
// One step from each named column, each column once, in the order written, as far as the spare SL goes. usage: the
// card's overcast.usage ({range?, target?: {AoE}, duration?, damage?, other?}: a column the spell does not have is
// missing); table: the system's overCastTable for the lore ({range: [{cost}], target, AoE, duration, damage, other}).
// Channelled power never overcasts. -> {spend: [{column, cost}], left, skipped: [{column, why}], none?}
const COLUMN_WORD = { range: "range", target: "targets", duration: "duration", damage: "damage", other: "other" };
export function overcastPlan({ available = 0, usage = {}, table = {}, columns = null, channelled = false } = {}) {
  let left = Math.max(0, Number(available) || 0);
  const out = { spend: [], left, skipped: [], asked: !!columns?.length };
  if (channelled) { out.none = "channelled power cannot overcast (Winds of Magic)"; return out; }
  if (!columns?.length) return out;
  for (const c of columns) {
    const u = usage?.[c], word = COLUMN_WORD[c] ?? c;
    if (!u) { out.skipped.push({ column: word, why: "the spell has none to raise" }); continue; }
    const row = c === "target" && u.AoE ? table?.AoE : table?.[c];
    const cost = Number(row?.[Number(u.count) || 0]?.cost);
    if (!Number.isFinite(cost)) { out.skipped.push({ column: word, why: "no further step on the table" }); continue; }
    if (cost > left) { out.skipped.push({ column: word, why: `costs ${cost} SL, ${left} spare` }); continue; }
    left -= cost;
    out.spend.push({ column: c, word: c === "target" && u.AoE ? "area" : word, cost });
  }
  out.left = left;
  return out;
}
export function overcastText(plan, spare) {
  if (plan.none) return spare > 0 ? `No overcast: ${plan.none}.` : "";
  const spent = plan.spend.map((s) => `${s.word} (${s.cost} SL)`);
  const skip = plan.skipped.map((s) => `${s.column}: ${s.why}`);
  if (!plan.asked) return spare > 0 ? `${spare} SL spare, none spent (the line named no overcast).` : "";
  if (!spare) return "Overcast: nothing spare to spend.";
  return `Overcast: ${spent.length ? listWords(spent) : "nothing"} bought from ${spare} spare SL${plan.left ? `, ${plan.left} left` : ""}.${skip.length ? ` Not bought: ${skip.join("; ")}.` : ""}`;
}

// ---------------------------------------------------------------- an NPC's boon on a Critical Casting
// The extra Critical Wound if the spell does damage, else the one that stops a dispel; the line's ", boon <name>" picks
// another. A cast that reached its number only by the system's Total Power has that boon already.
export const BOON_NAME = { wound: "Critical Cast (a Critical Wound on each one it wounds)", power: "Total Power (the roll's tens die added to the SL for overcasting)",
  unstoppable: "Unstoppable Force (it cannot be dispelled)" };
export function boonFor({ damaging = false, named = null, totalPower = false } = {}) {
  if (totalPower) return "power";
  if (named === "wound" && !damaging) return "unstoppable";
  return named ?? (damaging ? "wound" : "unstoppable");
}

// ---------------------------------------------------------------- the miscast or Wrath a card names
// result: the test's result ({minormis, majormis, catastrophicmis, null..., grimoiremiscast, wrath, wrathModifier}).
// -> [{key, label, modifier}] to roll, and nulled: what an ingredient took away
export function tablesToRoll(result = {}) {
  const r = result ?? {}, roll = [], nulled = [];
  if (r.catastrophicmis) roll.push({ key: "catastrophicmis", label: "Catastrophic Miscast", modifier: 0 });
  else if (r.majormis) roll.push({ key: "majormis", label: "Major Miscast", modifier: 0 });
  else if (r.minormis) roll.push({ key: "minormis", label: "Minor Miscast", modifier: 0 });
  if (r.nullcatastrophicmis) nulled.push("Catastrophic Miscast");
  if (r.nullmajormis) nulled.push("Major Miscast");
  if (r.nullminormis) nulled.push("Minor Miscast");
  if (r.grimoiremiscast) roll.push({ key: "grimoire-miscast", label: "Grimoire Miscast", modifier: 0 });
  if (r.wrath) roll.push({ key: "wrath", label: "Wrath of the Gods", modifier: Number(r.wrathModifier) || 0 });
  return { roll, nulled };
}

// ---------------------------------------------------------------- a touch
export const isTouch = (range) => /^touch\b/.test(lc(range));
export const isSelf = (target) => /^(?:you|self|caster)\b/.test(lc(target));
// A touch spell on an unwilling target in a fight needs an Opposed Melee (Brawling) Test first (Core p. 236). Unwilling
// by the line's word; else a target on another side than the caster (token dispositions), never the caster itself.
export function touchNeedsTest({ touch = false, inFight = false, willing = null, same = false, casterSide = 0, targetSide = 0 } = {}) {
  if (!touch || !inFight || same) return false;
  if (willing !== null) return !willing;
  return casterSide !== targetSide;
}

// ---------------------------------------------------------------- an effect's own test
// avoid: a scripted effect's transferData.avoidTest ({value: "none" | "custom" | "script" | "item", prevention,
// reversed, opposed, skill, characteristic, difficulty}). -> null (no test: put it on), {system: true} (only the
// system can run it: a script), or the test to give through the test engine.
export function avoidSpec(avoid) {
  const a = avoid ?? {};
  const v = lc(a.value || "none");
  if (v === "none" || !a.prevention) return null;
  if (v !== "custom" || !(a.skill || a.characteristic)) return { system: true };
  return { ...(a.skill ? { skill: String(a.skill) } : { characteristic: String(a.characteristic) }),
    difficulty: a.difficulty || "challenging", reversed: !!a.reversed, opposed: !!a.opposed };
}
// does the effect land? resisted by passing (or, opposed, by beating the caster's SL); reversed: the other way round
export function avoided({ succeeded = false, sl = 0, casterSl = 0, reversed = false, opposed = false } = {}) {
  const won = opposed ? Number(sl) > Number(casterSl) : !!succeeded;
  const lost = opposed ? Number(sl) < Number(casterSl) : !succeeded;
  return reversed ? lost : won;
}

// ---------------------------------------------------------------- the answer
const testText = (t) => `${t.roll} against ${t.target}, ${signed(t.sl)} SL`;
const rollText = (t) => `rolled ${t.roll ?? "?"}${t.modifier ? ` ${signed(t.modifier)}` : ""}: ${t.name ? `${t.name}. ` : ""}${t.text ?? ""}`.trim();
const critText = (c) => (c.deflected ? `the Critical Wound was turned by ${c.deflected}` : c.error ? `a Critical Wound (${c.error})`
  : `Critical Wound, ${c.loc ?? ""}${c.roll != null ? ` (rolled ${c.roll})` : ""}: ${c.name ?? "?"}${c.wounds ? `, ${c.wounds} Wounds` : ""}${c.waits ? ` (its test waits for ${c.waits})` : ""}`);
function targetText(t) {
  const out = [];
  if (t.touch?.waiting) return `${t.name}: the touch waits on their defence (${t.touch.pc ? "their player picks and rolls it" : "still being settled"}); you get a line when it lands or misses.`;
  if (t.touch) out.push(t.touch.won ? `the touch landed (${t.touch.text})` : `the touch missed (${t.touch.text}): nothing lands`);
  if (t.touch && !t.touch.won) return `${t.name}: ${out.join("; ")}.`;
  if (t.damage) {
    const d = t.damage;
    out.push(d.error ? `damage not applied (${d.error}): write "> Damage: ${t.name}, ${d.amount}${d.loc ? `, ${d.loc}` : ""}"`
      : `${d.amount} damage${d.loc ? `, ${d.loc}` : ""}: Wounds ${d.before} -> ${d.after}${d.ward ? " (a Ward saved them)" : ""}`);
    for (const c of d.crits ?? []) out.push(critText(c));
    for (const n of d.notes ?? []) out.push(String(n).replace(/\.\s*$/, ""));   // the line ends them
  }
  for (const e of t.effects ?? []) {
    out.push(e.state === "on" ? `${e.name} is on them${e.duration ? ` (${e.duration})` : ""}`
      : e.state === "resisted" ? `resisted ${e.name} (${e.test})`
        : e.state === "failed" ? `did not resist ${e.name} (${e.test}): it is on them${e.duration ? ` (${e.duration})` : ""}`
          : e.state === "owed" ? `${e.name} waits on their ${e.test}, owed in their player's window: it lands or not when they roll`
            : e.state === "away" ? `${e.name} not applied: their player is away, so their ${e.test} cannot be rolled`
              : e.state === "system" ? `${e.name} given to the system's own card (its test is a script's)`
              : e.state === "held" ? `${e.test ? `did not resist ${e.name} (${e.test}); ` : ""}${e.name}'s script waits on a dialog in the Gamemaster window (a test it asks for): answer it there`
                : `${e.name} could not be put on (${e.why ?? "?"}): apply it by the spell's text`);
  }
  return `${t.name}: ${out.length ? out.join("; ") : "nothing to apply by code"}.`;
}
// f: {kind, caster, spell, test: {roll, target, sl}, cn, channelled, outcome: "cast" | "failed" | "granted" | "refused" |
//     "channelled", mods: [..], critical, boon, tables: [{label, roll, modifier, name, text, error}], nulled: [..],
//     overcast: "<text>", targets: [targetText's], scripted, damaging, held: {sl, cn}, sin, round, next, notes: [..]}
export function answerLine(f) {
  const out = [TAG];
  const mods = (f.mods ?? []).filter(Boolean);
  const modText = mods.length ? ` (${mods.join("; ")})` : "";
  if (f.kind === "channel") {
    out.push(`${f.caster} channelled for ${f.spell}: ${testText(f.test)}${modText}. ${f.held ? `Power held: ${f.held.sl} of ${f.held.cn} SL${f.held.sl >= f.held.cn ? ", enough to cast" : ""}.` : ""}`);
  } else if (f.kind === "pray") {
    out.push(`${f.caster} prayed for ${f.spell}: ${testText(f.test)}${modText}. ${f.outcome === "granted" ? "The prayer is granted." : "The prayer is refused: nothing happens."}`);
  } else {
    const cn = `Casting Number ${f.cn}${f.channelled ? ` (${f.channelled} SL channelled before)` : ""}`;
    out.push(`${f.caster} cast ${f.spell}: ${testText(f.test)}${modText}, ${cn}. ${f.outcome === "cast" ? "It is cast." : "The casting failed: nothing happens."}`);
  }
  if (f.critical) out.push(`A Critical Casting${f.boon ? `: ${BOON_NAME[f.boon]}` : ""}.`);
  for (const t of f.tables ?? []) {
    out.push(t.error ? `${t.label}: not rolled (${t.error}): roll it from the card.` : `${t.label}, rolled in the open: ${rollText(t)} Apply what it says with your lines ("> Damage:", "> Do: condition", "> Do: sheet").`);
  }
  for (const n of f.nulled ?? []) out.push(`A ${n} was taken away by the ingredient.`);
  if (f.sin != null) out.push(`Sin is ${f.sin} now.`);
  if (f.overcast) out.push(f.overcast);
  const landed = f.outcome === "cast" || f.outcome === "granted";
  if (landed) {
    for (const t of f.targets ?? []) out.push(targetText(t));
    if (!f.scripted && !f.damaging) out.push("No scripted effect: apply it by the spell's text.");
    else if (!(f.targets ?? []).length) out.push("No target was named, so nothing was applied: name who it is on, or apply it by the spell's text.");
  }
  for (const n of f.notes ?? []) out.push(n);
  if (f.round) out.push(`Round ${f.round}.${f.next ? ` Next: ${f.next}'s turn.` : ""}`);
  return out.filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
}

// ---------------------------------------------------------------- Malignant Influence
// "> Do: influence on, <why>" sets a flag on the players' map; while it stands code ticks the system's own box on every
// cast and channel there. A caster of a Dark Lore is its own influence: theirs is never ticked.
export const DARK = /\b(?:dark|dhar|necromancy|daemonology|chaos|nurgle|slaanesh|tzeentch|khorne|undivided|warp)\b/i;
export const ticksInfluence = ({ flag = null, lores = [], winds = [] } = {}) => !!flag?.on && ![...lores, ...winds].some((l) => DARK.test(String(l)));
export const influenceWords = (flag) => (flag?.on ? `Malignant Influence here${flag.why ? ` (${flag.why})` : ""}: a failed cast or channel is a Minor Miscast` : "");
