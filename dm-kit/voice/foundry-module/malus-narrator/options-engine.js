// Malus Narrator: what the options note says (issue #99 Builds 1 and 2, brief project-files/briefs/spend-reminders.md).
// Pure, no Foundry: from plain data (the moments, what the PC holds, the player's level) it returns the note's head,
// its lines and its buttons. options.js keeps the hooks, the settings, the whisper and the clicks.
// Facts, never advice; never a Dark Deal; Fate and Resilience get no button ("Tell the DM"). Each use is said as the
// book says it (Core pp. 170-171). Build 2: Resolve's two timed uses (immune to Psychology until the end of next
// round; ignore every Critical Wound's penalties until the start of next round) are buttons too, where rounds are
// counted for the PC (resolve-mark.js keeps the spend on the sheet and ends it). Test: tools/test/options.test.mjs.
import { listWords } from "./psych-engine.js";
import { fireWords } from "./blast-engine.js";   // an Incendiary's hit (#121)
import { PAID } from "./furious-engine.js";      // what a Furious Assault costs (#179)

export const LEVELS = { all: "All reminders", matters: "Only when it matters", off: "Off" };
export const MERGE_MS = 2000;          // moments for one PC inside two seconds make one note
export const END = "Your choice. None of it is needed.";
// the moments: "fail" (an ordinary failed test, a short note), "hit" (a hit held), "condition", "crit",
// "psych" (a failed Fear, Terror or other Psychology test), "death", "marked" (the DM's > Do: options), "fight"
// (the session's first fight: Fortune's third use, one line), "misfire" (a PC's shot misfired and waits, #119),
// "scatter" (a PC's throw of a Blast weapon missed and waits before it scatters and goes off, #120), "furious" (a melee
// hit by a PC with Furious Assault: one extra attack, paid with an Advantage or the Move and with no point at all, #179)
const SHORT_ONLY = new Set(["fail", "fight"]);

// the level a login has: its own pick, else Off for one that had muted the old note, else All
export function levelOf({ level, oldMute } = {}) {
  if (level && LEVELS[level]) return level;
  return oldMute ? "off" : "all";
}

// "you pass on N or less": the test's own target, inside the 01-05 and 96-00 rule (Core p. 151)
export function passOn(target) {
  const t = Math.round(Number(target));
  if (!Number.isFinite(t)) return null;
  return Math.min(95, Math.max(5, t));
}
const two = (n) => String(n).padStart(2, "0");

// What +1 SL on the defence does to a held hit, by the system's own rule for who wins (WFRP4e 10.1.2 OpposedTest:
// the attacker wins on a higher SL, or an equal SL with a higher target; else the defender). "aside" or "less".
export function plusOneOnDefence({ atkSL, defSL, atkTarget, defTarget }) {
  const a = Number(atkSL), d = Number(defSL) + 1;
  const attackerWins = a > d || (a === d && Number(atkTarget) > Number(defTarget));
  return attackerWins ? "less" : "aside";
}

const pool = (pools, k) => Math.max(0, Number(pools?.[k] ?? 0) || 0);

// ---------------------------------------------------------------- Resolve's two timed uses (Build 2)
// "psych": immune to Psychology until the end of the next round; "crit": ignore all modifiers from all Critical Wounds
// until the start of the next round (Core p. 171). A spend covers rounds up to and including `until`, and ends with that
// round's end: spent in round 3, "psych" covers 3 and 4, "crit" covers 3 alone. round: the encounter's round where the
// PC stands; none yet (null or 0): the round counter opens at round 1.
export const TIMED_LABEL = {
  psych: "Spend 1 Resolve: immune to Psychology until the end of next round",
  crit: "Spend 1 Resolve: ignore Critical Wound penalties until the start of next round",
};
export function timedUntil(use, round) {
  const r = Math.max(1, Math.trunc(Number(round)) || 1);
  return use === "psych" ? r + 1 : r;
}
export const timedEnds = (until, endedRound) => until != null && Number.isFinite(Number(until)) && Number(endedRound) >= Number(until);
// the name of the effect that keeps the spend on the sheet (resolve-mark.js)
export const markName = (use, until) => (use === "psych" ? `Resolve: immune to Psychology to the end of round ${until}`
  : `Resolve: Critical Wound penalties ignored to the start of round ${Number(until) + 1}`);
// The words after a timed spend: the table's line and the DM's fact (it rides on the DM's next prompt). fears: what the
// PC's Fears held off are of; traits: their other Psychology (Hatred, Frenzy...: the DM's to play); dropped: owed
// Psychology tests taken off the list; crits: {off: wounds whose penalties code switched off, held: wounds whose
// modifiers only code switched off (the rest of the wound still works, #107), words: every wound the PC has, for what each
// says only in words}. Names only, never a pronoun.
export function timedSpent({ pc, use, until, resolveLeft, fears = [], traits = [], dropped = [], crits = {} }) {
  const head = `[Spend, from the DM Helper: ${pc} spent 1 Resolve (${resolveLeft} left): `;
  const tail = " Done by code: change nothing.]";
  if (use === "psych") {
    const parts = [];
    if (fears.length) parts.push(`holds off ${pc}'s Fear of ${listWords(fears)} until then (no -1 SL, no Cool Test to go closer, no round-end test)`);
    if (dropped.length) parts.push(`dropped the owed ${listWords(dropped)}`);
    parts.push(`skips ${pc} in any Fear or Terror that starts`);
    const said = parts.length > 1 ? `${parts.slice(0, -1).join(", ")}, and ${parts[parts.length - 1]}` : parts[0];
    return {
      table: `${pc} spends a Resolve point: immune to Psychology until the end of round ${until}.`,
      dm: `${head}immune to Psychology until the end of round ${until} (Core p. 171). Code ${said}.` +
        `${traits.length ? ` ${listWords(traits)} ${traits.length > 1 ? "are" : "is"} off until then too: yours to play.` : ""}${tail}`,
    };
  }
  const start = Number(until) + 1, off = crits.off ?? [], held = crits.held ?? [], words = crits.words ?? [];
  return {
    table: `${pc} spends a Resolve point: Critical Wound penalties are ignored until the start of round ${start}.`,
    dm: `${head}every Critical Wound's penalties are ignored until the start of round ${start} (Core p. 171).` +
      `${off.length ? ` Code switched off what ${listWords(off)} add${off.length > 1 ? "" : "s"} and puts it back then.` : ""}` +
      `${held.length ? ` Code switched off only the modifiers of ${listWords(held)} (the rest still works) and puts those back then.` : ""}` +
      ` What ${words.length ? `${listWords(words)} say${words.length > 1 ? "" : "s"}` : "a wound says"} only in words is yours to waive until then.${tail}`,
  };
}
// The words the round end's line says for someone whose timed spend just ended (a verb phrase after the name).
export function timedEnded({ use, fears = [], why = null }) {
  const ended = why ? "the Resolve spend ended with the encounter" : "the Resolve spend ended";
  if (use === "crit") return `has Critical Wound penalties again (${ended})`;
  return `is no longer immune to Psychology (${ended}): ${fears.length ? `the Fear of ${listWords(fears)} is back; ` : ""}` +
    "a creature that still causes Fear or Terror is yours to start by a line";
}
const condName = (c) => c.name ?? (c.key ? c.key[0].toUpperCase() + c.key.slice(1) : "?");

// A timed Resolve use's line: a button where rounds are counted for the PC (pools.timed), else "Tell the DM" (Build 1)
function timedLine(use, n, f) {
  const what = use === "psych" ? "immune to Psychology until the end of next round" : "ignore every Critical Wound's penalties until the start of next round";
  if (f.timed === false) return { key: `resolve-${use}`, text: `Resolve ${n}: ${what}. Tell the DM.` };
  return { key: `resolve-${use}`, text: `Resolve ${n}: ${what}.`, buttons: [{ action: `resolve-${use}`, label: TIMED_LABEL[use] }] };
}
const RESILIENCE = (n) => ({ key: "resilience", text: `Resilience ${n}: I Will Not Fail!: you choose this roll's number, and in an Opposed Test you win by at least 1 SL. Burned for good. Tell the DM.` });
const FATE = (n) => ({ key: "fate", text: `Fate ${n}: Die Another Day: alive, out of this encounter. How Did That Miss?: it never landed, you carry on. Burned for good. No button for these: type to the DM which one.` });

// The Fortune buttons a failed test allows: the system's own conditions (a failed test for the reroll, once each)
function fortuneButtons(test, label = "") {
  const out = [];
  if (!test?.messageId) return out;
  if (test.canReroll) out.push({ action: "reroll", messageId: test.messageId, label: `Reroll${label}` });
  if (test.canAddSL) out.push({ action: "addsl", messageId: test.messageId, label: `+1 SL${label}` });
  return out;
}

// A held hit as fight.js offers it, with the defence as this window reads it -> the "hit" moment's facts
export function heldFacts(h, def, now = Date.now()) {
  return { damage: h.damage, ...(h.ablaze ? { ablaze: h.ablaze, weapon: h.weapon } : {}), loc: h.loc, ...(h.vehicle ? { vehicle: h.vehicle } : {}), crit: !!h.crit, dear: !!h.dear,
    seconds: Math.max(0, Math.round((h.until - now) / 1000)), atkSL: h.atkSL, atkTarget: h.atkTarget, def };
}

// One moment -> {head, lines: [{key, text, buttons?}], full}
export function momentNote(m, pools) {
  const f = pools ?? {};
  const fortune = pool(f, "fortune"), resolve = pool(f, "resolve"), resilience = pool(f, "resilience"), fate = pool(f, "fate");
  const who = m.pc ?? "your character";
  const lines = [];
  const kind = m.kind;
  if (kind === "fail") {
    const t = m.test ?? {};
    const b = fortune > 0 ? fortuneButtons(t) : [];
    if (!b.length) return null;
    const p = passOn(t.target);
    const parts = b.map((x) => x.action === "reroll" ? `[Reroll] (you pass on ${two(p)} or less)` : "[+1 SL]");
    return { full: false, head: "", lines: [{ key: "fortune", text: `Failed, ${t.roll} against ${t.target}. Fortune ${fortune}: ${parts.join(" ")}.`, buttons: b }] };
  }
  if (kind === "fight") {
    if (fortune <= 0) return null;
    return { full: false, head: "", lines: [{ key: "fortune-act", text: `Fortune ${fortune}: at the start of any round you may spend one to act when you choose. Tell the DM.` }] };
  }
  let head = "";
  if (kind === "hit") {
    const h = m.hit ?? {};
    // an Incendiary's hit (#121): its Ablaze is all it does (Core p. 295), so +1 SL helps only when it turns the hit aside
    const fire = fireWords(h);
    // h.vehicle: the vehicle hit, when the PC steers it and rolled its defence (#129)
    head = `A hit is about to land on ${h.vehicle ? `the ${h.vehicle} ${who} steers` : who}: ${fire || `${h.damage} damage before armour and Toughness${h.vehicle ? "" : `, to the ${String(h.loc ?? "body").toLowerCase()}${h.crit ? ", a Critical" : ""}`}`}. It lands in ${h.seconds} seconds or when you take it.`;
    if (fortune > 0 && h.def) {
      const d = h.def, buttons = [], said = [];
      if (d.failed && d.canReroll && d.messageId) {
        buttons.push({ action: "reroll", messageId: d.messageId, label: "Reroll your defence" });
        said.push(`reroll your defence (you pass on ${two(passOn(d.target))} or less)`);
      }
      const aside = plusOneOnDefence({ atkSL: h.atkSL, defSL: d.sl, atkTarget: h.atkTarget, defTarget: d.target }) === "aside";
      if (d.canAddSL && d.messageId && (aside || !fire)) {
        buttons.push({ action: "addsl", messageId: d.messageId, label: "+1 SL on your defence" });
        said.push(`+1 SL on your defence ${aside ? "turns this hit aside" : "takes 1 off the damage"}`);
      }
      if (said.length) lines.push({ key: "fortune", text: `Fortune ${fortune}: ${said.join("; or ")}.`, buttons });
      else if (fire && d.canAddSL && d.messageId) lines.push({ key: "fortune", text: `Fortune ${fortune}: +1 SL on your defence would not turn this hit aside.` });
    }
    if (resilience > 0 && h.dear) lines.push(RESILIENCE(resilience));
  } else if (kind === "condition") {
    const cs = (m.conditions ?? []).filter((c) => c?.key);
    head = `${who} now has ${cs.map((c) => `${condName(c)}${Number(c.level) > 1 ? ` (${c.level})` : ""}`).join(" and ")}.`;
    if (resolve > 0) for (const c of cs) {
      const extra = c.key === "prone" ? " and regain 1 Wound" : c.key === "unconscious" ? " (it comes back at the round's end if its cause is still there)" : "";
      lines.push({ key: `resolve-${c.key}`, text: `Resolve ${resolve}: drop one ${condName(c)}${extra}.`,
        buttons: [{ action: "resolve", condition: c.key, name: condName(c), label: `Spend 1 Resolve: drop one ${condName(c)}` }] });
    }
    // a Broken: Resolve's immunity to Psychology too (the brief, "Resolve": "At a Psychology test or a Broken")
    if (resolve > 0 && cs.some((c) => c.key === "broken") && !f.marks?.psych && !f.immune) lines.push(timedLine("psych", resolve, f));
  } else if (kind === "crit") {
    const c = m.crit ?? {};
    head = `A Critical Wound lands on ${who}: ${c.name ?? "?"}${c.loc ? `, ${String(c.loc).toLowerCase()}` : ""}.`;
    if (resolve > 0 && c.penalty && !f.marks?.crit) lines.push(timedLine("crit", resolve, f));
  } else if (kind === "psych") {
    head = `${who} failed a ${m.what ?? "Psychology"} test.`;
    if (resolve > 0 && !f.marks?.psych && !f.immune) lines.push(timedLine("psych", resolve, f));
    if (resilience > 0) lines.push(RESILIENCE(resilience));
  } else if (kind === "death") {
    head = `${who} would die${m.why ? `: ${m.why}` : ""}.`;
    if (resilience > 0) lines.push(RESILIENCE(resilience));
    if (fate > 0) lines.push(FATE(fate));
  } else if (kind === "misfire") {   // a PC's shot misfired (fight.js, #119): +1 SL leaves the Fumble, so only a reroll helps
    const t = m.test, weapon = m.weapon ?? "weapon";
    head = `${who}'s ${weapon} misfired (Core p. 160): it explodes in the hand, ${m.damage != null ? `${m.damage} damage` : "the weapon's Damage plus the units die"} before armour and Toughness to the ${String(m.loc ?? "primary arm").toLowerCase()}, and the ${weapon} is destroyed. It lands in ${m.seconds} seconds.`;
    if (fortune > 0 && t?.canReroll && t.messageId) lines.push({ key: "fortune", text: `Fortune ${fortune}: reroll the shot (you pass on ${two(passOn(t.target))} or less); the new roll stands in its place.`,
      buttons: [{ action: "reroll", messageId: t.messageId, label: "Reroll the shot" }] });
    if (resilience > 0) lines.push(RESILIENCE(resilience));
  } else if (kind === "scatter") {   // a PC's Bomb or Incendiary missed (fight.js, #120): it scatters and goes off where it lands
    const t = m.test, weapon = m.weapon ?? "weapon";
    head = `${who}'s ${weapon} missed: it scatters (Core p. 163) and its Blast goes off where it lands${m.rating ? `, hitting everyone within ${m.rating} yards` : ""}. It lands in ${m.seconds} seconds.`;
    if (fortune > 0 && t?.canReroll && t.messageId) lines.push({ key: "fortune", text: `Fortune ${fortune}: reroll the throw (you pass on ${two(passOn(t.target))} or less); the new roll stands in its place.`,
      buttons: [{ action: "reroll", messageId: t.messageId, label: "Reroll the throw" }] });
    if (resilience > 0) lines.push(RESILIENCE(resilience));
  } else if (kind === "furious") {   // fight-furious.js (#179): what it costs, no point; the attack is the player's own roll
    const pays = m.pays ?? [], still = `${who} then goes nowhere until their next Turn`;
    head = `${who} hit in close combat: Furious Assault (Core p. 138) allows one extra attack now, once a Round.`;
    const cost = pays.length > 1 ? `, then pick what it costs: ${PAID.advantage}, or ${PAID.move} (${still}).`
      : `. It costs ${pays[0] === "move" ? `${PAID.move}: ${still}` : PAID.advantage}.`;
    if (pays.length) lines.push({ key: "furious", text: `Point at any foe in reach (hover over it and press T)${cost}`,
      buttons: pays.map((pay) => ({ action: "furious", pay, label: `Furious Assault: ${PAID[pay]}` })) });
  } else if (kind === "marked") {
    const t = m.test;
    head = t ? `The DM marks this failure as costly: ${t.what ? `${t.what}, ` : ""}${t.roll} against ${t.target}.` : "The DM marks this moment as costly.";
    if (fortune > 0 && t) {
      const b = fortuneButtons(t);
      const said = b.map((x) => x.action === "reroll" ? `reroll (you pass on ${two(passOn(t.target))} or less)` : "+1 SL");
      if (b.length) lines.push({ key: "fortune", text: `Fortune ${fortune}: ${said.join(", or ")}.`, buttons: b });
    }
    if (resilience > 0) lines.push(RESILIENCE(resilience));
    if (fate > 0 && m.deadly) lines.push(FATE(fate));
  } else return null;
  return { full: true, head, lines };
}

// Several moments for one PC (inside MERGE_MS) -> one note, or null when there is nothing to say at this level.
// -> {full, head, lines: [{key, text, buttons?}], end}
export function compose(moments, pools, level = "all") {
  if (level === "off") return null;
  const notes = (moments ?? []).filter((m) => !(level === "matters" && SHORT_ONLY.has(m?.kind)))
    .map((m) => momentNote(m, pools)).filter(Boolean);
  const lines = [], seen = new Set(), heads = [];
  for (const n of notes) {
    if (n.head && !heads.includes(n.head)) heads.push(n.head);
    for (const l of n.lines) if (!seen.has(l.key)) { seen.add(l.key); lines.push(l); }
  }
  if (!lines.length) return null;
  const full = notes.some((n) => n.full);
  return { full, head: heads.join(" "), lines, end: full ? END : "" };
}

// The buttons of a note, numbered as drawn (the chat message keeps them in its flags)
export const buttonsOf = (note) => (note?.lines ?? []).flatMap((l) => l.buttons ?? []);

// Is a button still possible? sheet: {fortune, resolve, conditions: {key: level}, and for the timed uses timed (rounds
// are counted where the PC stands), marks: {psych, crit} (running), immune (Immunity to Psychology), crits (how many
// Critical Wounds the PC has), furious (what may pay for a Furious Assault now, #179)}; test (for Fortune): {failed, fortuneUsed: {reroll, SL}} as the system has it,
// or null when the roll is gone
export function stillPossible(b, sheet, test) {
  if (!b) return false;
  if (b.action === "reroll") return !!test && pool(sheet, "fortune") > 0 && !!test.failed && !test.fortuneUsed?.reroll;
  if (b.action === "addsl") return !!test && pool(sheet, "fortune") > 0 && !test.fortuneUsed?.SL;
  if (b.action === "furious") return (sheet?.furious ?? []).includes(b.pay);
  if (b.action === "resolve") return pool(sheet, "resolve") > 0 && Number(sheet?.conditions?.[b.condition] ?? 0) > 0;
  // Build 2: a timed use while a point is held, rounds are counted where the PC stands, and the same use is not running
  if (b.action === "resolve-psych") return pool(sheet, "resolve") > 0 && sheet?.timed !== false && !sheet?.marks?.psych && !sheet?.immune;
  if (b.action === "resolve-crit") return pool(sheet, "resolve") > 0 && sheet?.timed !== false && !sheet?.marks?.crit && Number(sheet?.crits ?? 0) > 0;
  return false;
}

// The words after a Resolve spend: the table's line and the DM's fact (it rides on the DM's next prompt)
export function resolveSpent({ pc, condition, left, resolveLeft }) {
  const name = condition.name ?? condName(condition);
  const back = condition.key === "unconscious" ? " Unconscious comes back at the round's end if its cause is still there: that is yours to apply." : "";
  const prone = condition.key === "prone" ? " and regained 1 Wound" : "";
  return {
    table: `${pc} spends a Resolve point: one ${name} drops${condition.key === "prone" ? ", and 1 Wound comes back" : ""}.`,
    dm: `[Spend, from the DM Helper: ${pc} spent 1 Resolve (${resolveLeft} left) and dropped one ${name}${prone} (${left > 0 ? `${left} left` : "none left"}).${back} Done by code: change nothing.]`,
  };
}

// What the DM's > Do: options line answers: what was sent, or that the PC holds nothing to spend
export function markedAnswer({ pc, pools, deadly = false, hasTest = true }) {
  const held = [["Fortune", pool(pools, "fortune") && hasTest], ["Resilience", pool(pools, "resilience")], ["Fate", deadly && pool(pools, "fate")]]
    .filter(([, n]) => n).map(([k]) => `${k} ${pool(pools, k.toLowerCase())}`);
  if (!held.length) return `ok: ${pc} holds nothing to spend here: no need to wait for a spend`;
  return `ok: ${pc}'s player is shown the full note (${held.join(", ")}); wait for their word`;
}
