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

// "Blast at the well", "Wall of Fire towards the gate": the spell, and the place its area goes (area.js, #178)
export function splitPlace(head, names) {
  const whole = splitHead(head, names);
  if (whole.name) return { ...whole, places: [] };
  for (const m of [...String(head ?? "").matchAll(/\s+(?:at|towards?|to)\s+/gi)].reverse()) {
    const r = splitHead(head.slice(0, m.index), names);
    if (r.name) return { ...r, places: [head.slice(m.index).trim()] };
  }
  return { ...whole, places: [] };
}
// a part of the line that says where: "at the well", "towards Otto", "north"
export const saysWhere = (part) => /^(?:at|on|over|towards?|to)\s+\S/i.test(String(part ?? "").trim()) || /^(?:north|south|east|west)(?:-?(?:east|west))?$/i.test(String(part ?? "").trim());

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
// one hit's words, as the target's line has them (area-ops.js uses it for a hit an area's own rule makes)
export function harmWords(name, d) {
  if (!d) return [];
  const out = [d.error ? `damage not applied (${d.error}): write "> Damage: ${name}, ${d.amount}${d.loc ? `, ${d.loc}` : ""}"`
    : `${d.amount} damage${d.loc ? `, ${d.loc}` : ""}: Wounds ${d.before} -> ${d.after}${d.ward ? " (a Ward saved them)" : ""}`];
  for (const c of d.crits ?? []) out.push(critText(c));
  for (const n of d.notes ?? []) out.push(String(n).replace(/\.\s*$/, ""));   // the line ends them
  return out;
}
// what came of one effect put on somebody (magic.js putEffect, putData)
export const effectText = (e) => (e.state === "on" ? `${e.name} is on them${e.duration ? ` (${e.duration})` : ""}`
  : e.state === "resisted" ? `resisted ${e.name} (${e.test})`
    : e.state === "failed" ? `did not resist ${e.name} (${e.test}): it is on them${e.duration ? ` (${e.duration})` : ""}`
      : e.state === "owed" ? `${e.name} waits on their ${e.test}, owed in their player's window: it lands or not when they roll`
        : e.state === "away" ? `${e.name} not applied: their player is away, so their ${e.test} cannot be rolled`
          : e.state === "system" ? `${e.name} given to the system's own card (its test is a script's)`
            : e.state === "held" ? `${e.test ? `did not resist ${e.name} (${e.test}); ` : ""}${e.name}'s script waits on a dialog in the Gamemaster window (a test it asks for): answer it there`
              : `${e.name} could not be put on (${e.why ?? "?"}): apply it by the spell's text`);
export function targetText(t) {
  const out = [];
  if (t.touch?.rolls) return `${t.name}: the touch waits on ${t.touch.rolls}'s Opposed Melee (Brawling) Test, rolled by their player from their gold button; you get a line when it lands or misses.`;
  if (t.touch?.waiting) return `${t.name}: the touch waits on their defence (${t.touch.pc ? "their player picks and rolls it" : "still being settled"}); you get a line when it lands or misses.`;
  if (t.touch) out.push(t.touch.won ? `the touch landed (${t.touch.text})` : `the touch missed (${t.touch.text}): nothing lands`);
  if (t.touch && !t.touch.won) return `${t.name}: ${out.join("; ")}.`;
  if (t.damage) out.push(...harmWords(t.name, t.damage));
  out.push(...(t.effects ?? []).map(effectText));
  out.push(...(t.more ?? []));   // what an area's own rule did (area-ops.js, #178)
  return `${t.name}: ${out.length ? out.join("; ") : "nothing to apply by code"}.`;
}
// f: {kind, caster, spell, test: {roll, target, sl}, cn, channelled, outcome: "cast" | "failed" | "granted" | "refused" |
//     "channelled", mods: [..], critical, boon, tables: [{label, roll, modifier, name, text, error}], nulled: [..],
//     overcast: "<text>", targets: [targetText's], scripted, damaging, held: {sl, cn}, sin, sinWas (at a Wrath's roll),
//     dispels: ["<text>"], area: "<text>" (area.js), summon: "<text>" (what came, summon.js), round, next, notes: [..], pc: a player's cast from the sheet (Build 2: its own tag, the boon
//     theirs)}; outcome "dispelled": cast, then stopped
export function answerLine(f) {
  const out = [f.pc ? pcTag(f.kind) : TAG];
  const mods = (f.mods ?? []).filter(Boolean);
  const modText = mods.length ? ` (${mods.join("; ")})` : "";
  if (f.kind === "channel") {
    out.push(`${f.caster} channelled for ${f.spell}: ${testText(f.test)}${modText}. ${f.held ? `Power held: ${f.held.sl} of ${f.held.cn} SL${f.held.sl >= f.held.cn ? ", enough to cast" : ""}.` : ""}`);
  } else if (f.kind === "pray") {
    out.push(`${f.caster} prayed for ${f.spell}: ${testText(f.test)}${modText}. ${f.outcome === "granted" ? "The prayer is granted." : "The prayer is refused: nothing happens."}`);
  } else {
    const cn = `Casting Number ${f.cn}${f.channelled ? ` (${f.channelled} SL channelled before)` : ""}`;
    out.push(`${f.caster} cast ${f.spell}: ${testText(f.test)}${modText}, ${cn}. ${f.outcome === "cast" ? "It is cast." : f.outcome === "dispelled" ? "It was cast, and dispelled: nothing happens." : f.short ? `The Test passed, but its SL is short of the Casting Number: nothing happens.${f.short.fortune ? " They hold Fortune: +1 SL is theirs to add." : ""}` : "The casting failed: nothing happens."}`);
  }
  if (f.critical) out.push(`A Critical Casting${f.boon ? `: ${BOON_NAME[f.boon]}${f.pc ? ", the player's pick" : ""}` : ""}.`);
  for (const t of f.tables ?? []) {
    out.push(t.error ? `${t.label}: not rolled (${t.error}): roll it from the card.` : `${t.label}, rolled in the open: ${rollText(t)} Apply what it says with your lines ("> Damage:", "> Do: condition", "> Do: sheet").`);
  }
  for (const n of f.nulled ?? []) out.push(`A ${n} was taken away by the ingredient.`);
  if (f.sin != null) out.push(f.sinWas != null ? `Sin was ${f.sinWas} at that roll (the number its text counts by), ${f.sin} now.` : `Sin is ${f.sin} now.`);
  out.push(...(f.dispels ?? []));
  if (f.overcast) out.push(f.overcast);
  const landed = f.outcome === "cast" || f.outcome === "granted";
  if (landed) {
    if (f.area) out.push(f.area);   // an area (area.js, #178): where it is, and who is in it untouched
    if (f.summon) out.push(`The summoning: ${f.summon}`);   // a spell that calls creatures up (summon.js, #176)
    for (const t of f.targets ?? []) out.push(targetText(t));
    if (!f.scripted && !f.damaging) out.push("No scripted effect: apply it by the spell's text.");
    else if (!(f.targets ?? []).length && !f.area && !f.summon) out.push("No target was named, so nothing was applied: name who it is on, or apply it by the spell's text.");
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

// ==================================================================== Build 2a: a player's spells
// (brief "Build 2", step 2a). A player casts or channels from their own sheet; code fills in what the rules add, waits
// for a reroll before a miscast, applies a cast with nothing left to choose, keeps held power. Prayers share all
// of it that fits them; what is theirs alone is under Build 2b.
export const PC_TAG = "[Magic, from the DM Helper: a player's cast. Rolled by the player from their sheet, applied by code: do not roll or apply any of it again.]";
export const PRAY_TAG = "[Magic, from the DM Helper: a player's prayer. Rolled by the player from their sheet, applied by code: do not roll or apply any of it again.]";
export const pcTag = (kind) => (kind === "pray" ? PRAY_TAG : PC_TAG);
export const HOLD_TAG = "[Magic, from the DM Helper: held power.]";   // a caster's held power kept or lost (NPC or PC)
export const WAIT_TAG = "[Magic, from the DM Helper: a player's cast waits.]";   // the DM's digest while a miscast waits
export const PRAY_WAIT_TAG = "[Magic, from the DM Helper: a player's prayer waits.]";   // and while the Wrath of the Gods does

// ---------------------------------------------------------------- standing modifiers
// "> Do: casting|praying <who|here>, <-10 | +1 SL [Lore] | none | off>[, N rounds|minutes|hours|days][, <reason>]",
// read by panel\do_lines.py into args {kind, who, here, off, tens, sl, lore, none, for: {n, unit} | null, why}.
// casting counts for Casting and Channelling Tests, praying for Pray Tests (brief, "A standing modifier").
export const STANDING_KINDS = ["casting", "praying"];
export const MOD_LIMITS = { lo: -30, hi: 60 };   // every modifier together, Very Hard to Very Easy (Core pp. 153, 162)
export const UNITS = { rounds: 10, minutes: 60, hours: 3600, days: 86400 };   // seconds; a Round is about 10 seconds (Core p. 156)
export function standingCheck(a = {}) {
  const kind = lc(a.kind);
  if (!STANDING_KINDS.includes(kind)) return { error: `"${a.kind}" is neither casting nor praying` };
  const here = !!a.here, who = String(a.who ?? "").trim();
  if (!here && !who) return { error: "the line names nobody: a character, or here" };
  if (a.off) return { kind, here, who, off: true };
  const tens = Math.trunc(Number(a.tens) || 0), sl = Math.trunc(Number(a.sl) || 0), none = !!a.none;
  if (!none && !tens && !sl) return { error: "the line changes nothing: -10, -1 SL, none or off" };
  if (tens % 10) return { error: `${tens}: a Difficulty change goes in tens` };
  const f = a.for ? { n: Math.trunc(Number(a.for.n) || 0), unit: lc(a.for.unit) } : null;
  if (f && (!(f.n > 0) || !(f.unit in UNITS))) return { error: "the time is N rounds, minutes, hours or days" };
  return { kind, here, who, off: false, tens: none ? 0 : tens, sl: none ? 0 : sl, lore: none || !sl ? "" : String(a.lore ?? "").trim(), none,
    for: f, why: String(a.why ?? "").trim().slice(0, 120) };
}
const timeWords = (f) => (f ? `${f.n} ${f.n === 1 ? f.unit.replace(/s$/, "") : f.unit}` : "");
// "-10 (Cloying Tongue)", "+1 SL to Ghyran (the old grove)", "no casting or channelling at all (Speak in Tongues)"
export function standingWords(s) {
  const what = s.none ? (s.kind === "praying" ? "no praying at all" : "no casting or channelling at all")
    : [s.tens ? signed(s.tens) : "", s.sl ? `${signed(s.sl)} SL${s.lore ? ` to ${s.lore}` : ""}` : ""].filter(Boolean).join(", ");
  return `${what}${s.why ? ` (${s.why})` : ""}`;
}
// a modifier kept to a Lore ("+1 SL Ghyran") counts only for a caster whose spell is of it, by Lore or by Wind
export function loreMatches(lore, { lores = [], winds = [] } = {}) {
  const w = lc(lore).replace(/^(?:the\s+)?lore\s+of\s+(?:the\s+)?/, "");
  if (!w) return true;
  return [...lores, ...winds].some((x) => { const y = lc(x).replace(/^(?:the\s+)?lore\s+of\s+(?:the\s+)?/, ""); return !!y && (y === w || y.replace(/s$/, "") === w.replace(/s$/, "")); });
}
// the standing modifiers that count for one test, added up. list: [{kind, tens, sl, lore, none, why, on}] (on: "here" or
// a name). -> {tens, sl, none: the first "none" or null, words: [..], count}
export function standingSum(list, { kind = "casting", lores = [], winds = [] } = {}) {
  const out = { tens: 0, sl: 0, none: null, words: [], count: 0 };
  for (const s of list ?? []) {
    if (lc(s.kind) !== kind) continue;
    if (s.none) { out.none ??= s; out.count++; continue; }
    if (s.sl && s.lore && !loreMatches(s.lore, { lores, winds })) continue;
    out.tens += Number(s.tens) || 0;
    out.sl += Number(s.sl) || 0;
    out.words.push(`${standingWords(s)}${s.on === "here" ? ", here" : ""}`);
    out.count++;
  }
  return out;
}
// what code may add to a test's modifier so that everything together stays inside the book's limits; it only ever
// takes off code's own part, never pushes the player's own the other way
export function withinLimits({ base = 0, add = 0, lo = MOD_LIMITS.lo, hi = MOD_LIMITS.hi } = {}) {
  const b = Number(base) || 0, a = Number(add) || 0;
  if (a < 0) return Math.max(a, Math.min(0, lo - b));
  if (a > 0) return Math.min(a, Math.max(0, hi - b));
  return 0;
}
// how long a standing modifier lasts: rounds in a fight by its rounds, else by the game clock. -> the effect's duration,
// our own record of when it ends (the table GM's window takes it off then), and the words
export function standingTime(f, { combat = null, worldTime = 0 } = {}) {
  if (!f) return { duration: {}, ends: null, words: "until it is taken off" };
  if (f.unit === "rounds" && combat?.id) {
    return { duration: { rounds: f.n, startRound: Number(combat.round) || 1, startTurn: Number(combat.turn) || 0, combat: combat.id },
      ends: { combat: combat.id, round: (Number(combat.round) || 1) + f.n }, words: `${timeWords(f)} of this fight` };
  }
  const seconds = f.n * UNITS[f.unit];
  return { duration: { seconds, startTime: Number(worldTime) || 0 }, ends: { time: (Number(worldTime) || 0) + seconds },
    words: f.unit === "rounds" ? `${timeWords(f)} (${seconds} seconds of game time: no fight is on)` : timeWords(f) };
}
// has it run out? ends {combat, round} counts in that fight (gone: over), {time} by the game clock
export function standingOver(ends, { combats = [], worldTime = 0 } = {}) {
  if (!ends) return false;
  if (ends.combat) { const c = (combats ?? []).find((x) => x?.id === ends.combat); return !c || Number(c.round) >= Number(ends.round); }
  if (ends.time != null) return Number(worldTime) >= Number(ends.time);
  return false;
}
export function standingLeft(ends, { combats = [], worldTime = 0 } = {}) {
  if (!ends) return "until taken off";
  if (ends.combat) { const c = (combats ?? []).find((x) => x?.id === ends.combat); const n = c ? Number(ends.round) - Number(c.round) : 0; return `${n} Round${n === 1 ? "" : "s"} left`; }
  const s = Math.max(0, Number(ends.time) - Number(worldTime));
  return s >= 86400 ? `${Math.ceil(s / 86400)} days left` : s >= 3600 ? `${Math.ceil(s / 3600)} hours left` : `${Math.max(1, Math.ceil(s / 60))} minutes left`;
}

// ---------------------------------------------------------------- what code fills into a player's dialog
// kind: cast | channel | pray. armour: armourPenalty's answer (nothing for a prayer); influence: the scene's flag when
// it ticks for this caster; standing: standingSum's; grimoire: grimoireFill's; inFight. -> {refuse, sl, tens,
// influence, noUntil, notes}. Code adds sl and tens itself when the roll is made, so the player sees them before they roll
// and cannot take them out; what the player types stays theirs (brief, "Before the roll").
export function fillFor({ kind = "cast", who = "They", armour = null, influence = null, standing = null, grimoire = null, inFight = false } = {}) {
  const pray = kind === "pray", out = { refuse: null, sl: 0, tens: 0, influence: false, noUntil: false, notes: [] };
  if (standing?.none) {
    out.refuse = `${who} cannot ${pray ? "pray" : "cast or channel"} now: ${standingWords(standing.none)}.`;
    return out;
  }
  if (!pray && armour?.note) { out.sl += Number(armour.sl) || 0; out.notes.push(armour.note); }
  if (!pray && grimoire) { out.sl += grimoire.sl; out.notes.push(grimoire.note); }
  if (standing?.count) {
    out.sl += standing.sl; out.tens += standing.tens;
    for (const w of standing.words) out.notes.push(`${w} (a standing modifier)`);
  }
  if (!pray && influence?.on) { out.influence = true; out.notes.push(influenceWords(influence)); }
  if (kind === "channel" && inFight) { out.noUntil = true; out.notes.push("in a fight: one Channelling Test an Action, so no \"Channel until success\" (Winds of Magic)"); }
  return out;
}
// a spell not memorised is cast from a grimoire, its Casting Number doubled (Winds of Magic). Where the system has
// doubled it already (its data shows twice the number), nothing more; else code asks for that many more SL.
export function grimoireFill({ memorised = true, cn = 0, doubled = false } = {}) {
  const n = Number(cn) || 0;
  if (memorised !== false || n <= 0 || doubled) return null;
  return { sl: -n, note: `-${n} SL: not memorised, so cast from a grimoire with its Casting Number doubled (${n} to ${2 * n}; Winds of Magic)` };
}
// "Mantle of Power is still on Gundrik: it must end or be dispelled before it is cast again (Winds of Magic)."
export const inEffectText = (spell, on, kind = "cast") => `${spell} is still in effect on ${listWords(on)}: ${kind === "pray" ? "it must end before you pray for it again (Core p. 217)"
  : "it must end or be dispelled before it is cast again (Winds of Magic, Spellcasting Limitations)"}.`;

// ---------------------------------------------------------------- the miscast after a player's roll
// After a success it is rolled at once: nothing rerolls a success. After a failed roll the player may reroll (Fortune
// or a Dark Deal), so code waits as the fight engine does (fight.js REROLL_MS, DEAR_MS): 15 seconds while they hold
// Fortune, 30 for a Major Miscast (or worse) or the Wrath of the Gods, Fortune or not; a roll that was a reroll already
// stands.
export const HOLD_MS = { reroll: 15000, dear: 30000 };
export function miscastHold({ pc = false, ok = false, rerolled = false, fortune = 0, tables = [] } = {}) {
  const coming = (tables ?? []).filter((t) => /miscast|wrath/i.test(t.label ?? t.key ?? ""));
  if (!pc || ok || rerolled || !coming.length) return 0;
  if (coming.some((t) => /major|catastrophic|wrath/i.test(t.label ?? t.key ?? ""))) return HOLD_MS.dear;
  return Number(fortune) > 0 ? HOLD_MS.reroll : 0;
}
// the one line the table sees while it waits
export const aOrThe = (l) => (/^wrath/i.test(l) ? `the ${l}` : `a ${l}`);
const capital = (s) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
export const comingLine = ({ caster, labels = [], seconds }) =>
  `${capital(listWords(labels.map(aOrThe)))} is coming for ${caster}: they may reroll (Fortune or a Dark Deal) within ${Math.max(1, Math.round(Number(seconds) || 0))} seconds, and the reroll stands in its place.`;
// the DM's digest while it waits (as fight.js misfireHoldLine)
export const holdLine = ({ kind = "cast", caster, player, spell, labels = [], seconds }) =>
  `${kind === "pray" ? PRAY_WAIT_TAG : WAIT_TAG} ${caster}'s ${spell} failed and ${listWords(labels.map(aOrThe))} waits on ${player ?? "their player"} (they may reroll; up to ${Math.max(1, Math.round(Number(seconds) || 0))} seconds). ` +
  `Code rolls it and tells you. Until that line comes: tell nothing of ${kind === "pray" ? "the prayer or the Wrath" : "the cast or the miscast"}, and apply nothing.`;

// a +1 SL (Fortune) or an edit after the DM had the roll's result, or after code had applied it
export const wrathDoneText = "The Wrath of the Gods came for the first roll: no second one for the reroll.";
export const changedText = ({ was, now }) => `The roll changed after you had its result: ${signed(was)} SL before, ${signed(now)} SL now (a +1 SL, or an edit). This result stands in place of that one.`;
export const lateChangeText = ({ kind = "cast", caster, spell, was, now }) =>
  `${pcTag(kind)} ${caster}'s ${spell}: its roll changed after code had applied it (${signed(was)} SL before, ${signed(now)} SL now): code applies nothing more. If the SL buys something, rule it by the spell's text.`;

// an area effect code could not lay on the map (area.js, #178): no yards there, or no size it can read
export const unplacedText = (names) => `Its area effect${names.length > 1 ? "s" : ""} (${names.join(", ")}): code cannot measure it on this map, so say who is in it and apply it by the spell's text.`;

// ---------------------------------------------------------------- what a successful cast still waits for
// The player's own choices, never code's: a Critical Casting's boon, the spare SL they may overcast with, and a target
// when the spell needs one; for an area (area.js, #178) their click instead: its spot, or the button of one centred on
// them. Nothing left: code applies it at once. -> ["boon" | "overcast" | "target" | "point"]
export const needsTarget = (target) => !isSelf(target) && !/^special\b/i.test(lc(target));
export function waitsFor({ critical = false, boon = null, spare = 0, targets = 0, needsTarget: need = true, point = false } = {}) {
  const out = [];
  if (critical && !boon) out.push("boon");
  if (Number(spare) > 0) out.push("overcast");
  if (need && !Number(targets)) out.push("target");
  if (point) out.push("point");
  return out;
}
// the gold button's words
export function applyLabel({ spell, targets = [], self = false, boon = null, critical = false } = {}) {
  if (critical && !boon) return `${spell}: pick the Critical Casting's boon`;
  if (self) return `${spell}: apply it`;
  return targets.length ? `${spell}: apply to ${listWords(targets)}` : `${spell}: target someone, then apply`;
}
export const BOON_SHORT = { wound: "Critical Wound", power: "Total Power", unstoppable: "Unstoppable Force" };
// the overcasts the player spent on the card: each column with a count above none
export function spentOvercasts(usage = {}) {
  const out = [];
  for (const [k, u] of Object.entries(usage ?? {})) {
    const n = Number(u?.count) || 0;
    if (n > 0) out.push(`${k === "target" && u.AoE ? "area" : COLUMN_WORD[k] ?? k}${n > 1 ? ` x${n}` : ""}`);
  }
  return out;
}
export function playerOvercastText({ usage = {}, available = 0 } = {}, kind = "cast") {
  const spent = spentOvercasts(usage), left = Number(available) || 0;
  if (kind === "pray") {   // a prayer's extras: one for each +2 SL (Core p. 220)
    const rest = left > 0 ? `${left} extra${left === 1 ? "" : "s"} for its SL not bought (the player's choice).` : "";
    return spent.length ? `Extras bought by the player: ${listWords(spent)}.${rest ? ` ${rest}` : ""}` : rest;
  }
  if (!spent.length) return left > 0 ? `${left} SL spare, not overcast (the player's choice).` : "";
  return `Overcast by the player: ${listWords(spent)}${left > 0 ? `, ${left} SL left unspent` : ""}.`;
}

// ---------------------------------------------------------------- held power (Winds of Magic, Channelling)
// spells: [{name, sl, lore, wind}] with power held (the system's cn.SL); with Winds of Magic Channelling the SL is kept
// on every spell of the Lore, so it counts once a Lore. -> [{what, sl, spells}]
export function heldOf(spells) {
  const by = new Map();
  for (const s of spells ?? []) {
    const sl = Number(s.sl) || 0;
    if (sl <= 0) continue;
    const what = String(s.wind || s.lore || s.name || "power");
    const k = lc(what), h = by.get(k) ?? { what, sl: 0, spells: [] };
    h.sl = Math.max(h.sl, sl); h.spells.push(s.name);
    by.set(k, h);
  }
  return [...by.values()];
}
export const heldWords = (who, held) => (held?.length ? `${who} holds ${listWords(held.map((h) => `${h.sl} SL of ${h.what}`))}` : "");
// Hurt or Surprised while holding power, or the DM's "> Do: interrupt": a Hard (-20) Cool Test or the power is lost and
// a Minor Miscast follows (Winds of Magic)
export const HELD_TEST = { skill: "Cool", difficulty: "hard" };
export const heldLostText = ({ who, held, test, table }) => `${who} lost hold of the power (Hard Cool Test, ${test}): ${listWords(held.map((h) => `${h.sl} SL of ${h.what}`))} gone. ${table}`;
export const heldKeptText = ({ who, test }) => `${who} kept hold of the power (Hard Cool Test, ${test}).`;

// ==================================================================== Build 2b: a player's prayers, Sin, dispelling
// (brief "Build 2", step 2b). A prayer goes the way of a cast (2a) where it fits; the rest is here.

// ---------------------------------------------------------------- Sin
// Sin falls by one for a prayer that brought the Wrath, once, after its table is rolled (Core p. 218)
export const sinAfterWrath = (sin) => Math.max(0, (Number(sin) || 0) - 1);
export const sinWords = (who, n) => (Number(n) > 0 ? `${who} has ${Number(n)} Sin` : "");   // the table state
export const sinLine = ({ who, was, now, why = "" }) => `${who}'s Sin goes from ${was} to ${now}${why ? `: ${why}` : ""}.`;   // the table's line

// ---------------------------------------------------------------- dispelling (Winds of Magic, Dispelling; Core p. 237)
// The SL a cast still needs: its Casting Number less the power channelled for it.
export const needOf = ({ cn = 0, channelled = 0 } = {}) => Math.max(0, (Number(cn) || 0) - (Number(channelled) || 0));
// An Opposed Language (Magick) Test. The dispeller wins on the higher SL, a tie on the higher skill (Core p. 153): the spell is
// gone. Else the cast goes on at the opposed SL, and stands if that still reaches its number; Total Power (power) is
// cast whatever its number, but can be dispelled. The system only takes one SL off the other and reads its own card
// (10.1.2: a double or a +1 SL of the cast's survives any dispel there), so code judges it here.
export function dispelResult({ cast, dispel, need = 0, power = false }) {
  const mine = Number(cast?.sl) || 0, theirs = Number(dispel?.sl) || 0, left = mine - theirs;
  const won = theirs > mine || (theirs === mine && (Number(dispel?.skill) || 0) > (Number(cast?.skill) || 0));
  return { won, left, stands: !won && (power || left >= need) };
}
// The cast after the dispels rolled against it, in their order (its own SL may have changed since: a player's +1 SL).
// dispels: [{who, roll: {roll, target, sl}, skill}]. -> {left, won, stands, texts}
export function afterDispels({ sl = 0, skill = 0, need = 0, power = false, dispels = [] } = {}) {
  const out = { left: Number(sl) || 0, won: false, stands: true, texts: [] };
  for (const d of dispels) {
    if (!out.stands) break;
    const castSl = out.left, r = dispelResult({ cast: { sl: castSl, skill }, dispel: { sl: d.roll?.sl, skill: d.skill }, need, power });
    Object.assign(out, r);
    out.texts.push(dispelText({ who: d.who, roll: d.roll, castSl, ...r }));
  }
  return out;
}
// What the caster may overcast with then: the SL over its number (by Winds of Magic; by Core half of them), and Total
// Power's tens die
export const spareAfter = ({ left = 0, need = 0, tens = 0, wom = true } = {}) =>
  (wom ? Math.max(0, left - need) + (Number(tens) || 0) : Math.floor(Math.max(0, left - need) / 2));
// A player's dispel that did not stop the spell: does code wait for their Fortune? As after a blow, 15 seconds while they
// hold some and it could still count: a reroll of a failed Test, or +1 SL where that is enough. -> ms, 0 for no wait
export function dispelHold({ cast, dispel, need = 0, power = false, fortune = 0, failed = false, spent = false } = {}) {
  const now = (more) => dispelResult({ cast, dispel: { ...dispel, sl: (Number(dispel?.sl) || 0) + more }, need, power }).stands;
  if (!(Number(fortune) > 0) || spent || !now(0)) return 0;
  return failed || !now(1) ? HOLD_MS.reroll : 0;
}
// what these dispels took off a cast between them
export const dispelledBy = (dispels = []) => dispels.reduce((n, d) => n + (Number(d.roll?.sl) || 0), 0);
export function dispelText({ who, roll, castSl, won, left, stands }) {
  const test = `(Opposed Language (Magick) Test: ${testText(roll)}, against its ${signed(castSl)} SL)`;
  if (won) return `${who} dispelled it ${test}.`;
  return `${who} tried to dispel it ${test}: ${stands ? `it stands, at ${signed(left)} SL` : `${signed(left)} SL is left, short of its Casting Number`}.`;
}
export const letText = (who) => `${who} let it come (their player's choice).`;
export const awayText = (who) => `${who} could have dispelled it, but their player is away.`;
// May this one try? skill: their Language (Magick), 0 without it; down: Surprised, Stunned or Unconscious; spent: a
// dispel tried this Round already; target: the spell is on them; near: the spell's targets as they stand to them
// ([{yards, seen}]); wp: their Willpower, in yards.
export function mayDispel({ skill = 0, down = false, spent = false, target = false, near = [], wp = 0 } = {}) {
  if (!(Number(skill) > 0) || down || spent) return false;
  return !!target || (near ?? []).some((n) => n.seen && Number(n.yards) <= Number(wp));
}
// An NPC dispels by itself at its first chance each Round, as a target that does not want the spell (as a touch reads it:
// the line's word, else the sides), unless the DM switched it off ("> Do: dispel <name>, off").
export function npcDispels({ skill = 0, down = false, spent = false, target = false, off = false, willing = null, casterSide = 0, targetSide = 0 } = {}) {
  if (off || !target || !mayDispel({ skill, down, spent, target })) return false;
  return willing !== null ? !willing : casterSide !== targetSide;
}
export const dispelLabel = ({ spell, sl = 0 }) => `Dispel ${spell} (Language (Magick) against ${signed(sl)} SL)`;
export const letLabel = ({ spell }) => `${spell}: let it come`;
export const DISPEL_TAG = "[Magic, from the DM Helper: a dispel waits.]";   // the DM's digest while a PC may dispel
export const offerWords = ({ caster, spell, names = [] }) => `${caster}'s ${spell} waits on ${listWords(names)}: dispel it, or let it come`;   // the table state
export const offerLine = ({ caster, spell, names = [] }) =>
  `${DISPEL_TAG} ${caster}'s ${spell} is cast, and ${listWords(names)} may dispel it: their player picks "Dispel" or "let it come". You may prompt them, never choose for them. ` +
  "Code tells you what came of the spell. Until that line comes: tell nothing of what it does, and apply nothing.";
// the DM's line when a run has waited long enough for one (as an attack's, blows-engine.js waitedLine)
export const offerWaitedLine = ({ what, names = [], minutes }) =>
  `${DISPEL_TAG} "${what}" still waits on ${listWords(names)} after ${minutes} minutes (dispel it, or let it come): its result comes when they pick. Prompt them; never send the line again.`;
// what the table sees: the offer, a player's dispel that fell short, a dispel rolled when the spell was settled
export const offerPost = ({ caster, spell, names = [] }) => `${caster} casts ${spell}. ${listWords(names)} may dispel it or let it come, on their gold buttons; the spell waits for that.`;
export const dispelShortPost = ({ who, spell, seconds }) => `${who}'s dispel does not stop ${spell}: they may spend Fortune on it (a reroll, or +1 SL) within ${Math.max(1, Math.round(Number(seconds) || 0))} seconds.`;
export const dispelSpentPost = ({ who, spell }) => `${who} has tried a dispel this Round already: this roll changes nothing for ${spell}.`;
// the player's apply click, when a dispel first rolled at it gave back the overcasts they had bought
export const boughtBackText = ({ spell, left }) => `${spell}: a dispel took SL off it, so what you bought is given back. Buy again from the ${left} SL left on its card, then press the button again.`;
export const dispelLatePost = ({ who, spell }) => `${spell} is settled already: ${who}'s dispel roll changes nothing.`;

// ---------------------------------------------------------------- the Round's record
// Kept on the fight for the Round it is in: {combat, round, dispelled: [token ids], lores: [{id: a token's, lores}]}: who
// has tried a dispel (one a Round), and which Lores were cast on whom. (Lists, not keys: Foundry merges a flag's keys, so
// last Round's would stay.)
export function roundRecord(rec, { combat, round }) {
  if (rec && rec.combat === combat && Number(rec.round) === Number(round)) return rec;
  return { combat, round, dispelled: [], lores: [] };
}
export const withDispel = (rec, id) => ({ ...rec, dispelled: [...new Set([...rec.dispelled, id])] });
const loresOn = (rec, id) => (rec?.lores ?? []).find((x) => x.id === id)?.lores ?? [];
export function withLore(rec, tokenIds, lores) {
  const ids = [...new Set(tokenIds ?? [])], add = (lores ?? []).map(lc).filter(Boolean);
  return { ...rec, lores: [...rec.lores.filter((x) => !ids.includes(x.id)), ...ids.map((id) => ({ id, lores: [...new Set([...loresOn(rec, id), ...add])] }))] };
}
// A caster gains +1 Advantage when a target of theirs has had a spell of that Lore cast on it earlier in the Round (Winds
// of Magic, Advantage and Magic): the first such target's token id, or null
export const sameLore = (rec, tokenIds, lores) =>
  (tokenIds ?? []).find((id) => loresOn(rec, id).some((l) => (lores ?? []).some((x) => lc(x) === l))) ?? null;
export const sameLoreText = (target, lore) => `+1 Advantage: ${target} already had a spell of the same Lore${lore ? ` (${lore})` : ""} cast on it this Round`;
