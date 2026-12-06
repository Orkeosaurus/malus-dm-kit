// Malus Narrator: what the options note says (issue #99 Build 1, brief project-files/briefs/spend-reminders.md).
// Pure, no Foundry: from plain data (the moments, what the PC holds, the player's level) it returns the note's head,
// its lines and its buttons. options.js keeps the hooks, the settings, the whisper and the clicks.
// Facts, never advice; never a Dark Deal; Fate and Resilience get no button ("Tell the DM"). Each use is said as the
// book says it (Core pp. 170-171). Test: tools/test/options.test.mjs.

export const LEVELS = { all: "All reminders", matters: "Only when it matters", off: "Off" };
export const MERGE_MS = 2000;          // moments for one PC inside two seconds make one note
export const END = "Your choice. None of it is needed.";
// the eight moments: "fail" (an ordinary failed test, a short note), "hit" (a hit held), "condition", "crit",
// "psych" (a failed Fear, Terror or other Psychology test), "death", "marked" (the DM's > Do: options), "fight"
// (the session's first fight: Fortune's third use, one line)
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
const condName = (c) => c.name ?? (c.key ? c.key[0].toUpperCase() + c.key.slice(1) : "?");

const RESILIENCE = (n) => ({ key: "resilience", text: `Resilience ${n}: I Will Not Fail!: you choose this roll's number, and in an Opposed Test you win by at least 1 SL. Burned for good. Tell the DM.` });
const FATE = (n) => ({ key: "fate", text: `Fate ${n}: Die Another Day: alive, out of this encounter. How Did That Miss?: it never landed, you carry on. Burned for good. Tell the DM which.` });

// The Fortune buttons a failed test allows: the system's own conditions (a failed test for the reroll, once each)
function fortuneButtons(test, label = "") {
  const out = [];
  if (!test?.messageId) return out;
  if (test.canReroll) out.push({ action: "reroll", messageId: test.messageId, label: `Reroll${label}` });
  if (test.canAddSL) out.push({ action: "addsl", messageId: test.messageId, label: `+1 SL${label}` });
  return out;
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
    head = `A hit is about to land on ${who}: ${h.damage} damage before armour and Toughness, to the ${String(h.loc ?? "body").toLowerCase()}${h.crit ? ", a Critical" : ""}. It lands in ${h.seconds} seconds or when you take it.`;
    if (fortune > 0 && h.def) {
      const d = h.def, buttons = [], said = [];
      if (d.failed && d.canReroll && d.messageId) {
        buttons.push({ action: "reroll", messageId: d.messageId, label: "Reroll your defence" });
        said.push(`reroll your defence (you pass on ${two(passOn(d.target))} or less)`);
      }
      if (d.canAddSL && d.messageId) {
        buttons.push({ action: "addsl", messageId: d.messageId, label: "+1 SL on your defence" });
        said.push(`+1 SL on your defence ${plusOneOnDefence({ atkSL: h.atkSL, defSL: d.sl, atkTarget: h.atkTarget, defTarget: d.target }) === "aside" ? "turns this hit aside" : "takes 1 off the damage"}`);
      }
      if (said.length) lines.push({ key: "fortune", text: `Fortune ${fortune}: ${said.join("; or ")}.`, buttons });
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
  } else if (kind === "crit") {
    const c = m.crit ?? {};
    head = `A Critical Wound lands on ${who}: ${c.name ?? "?"}${c.loc ? `, ${String(c.loc).toLowerCase()}` : ""}.`;
    if (resolve > 0 && c.penalty) lines.push({ key: "resolve-crit", text: `Resolve ${resolve}: ignore every Critical Wound's penalties until the start of next round. Tell the DM.` });
  } else if (kind === "psych") {
    head = `${who} failed a ${m.what ?? "Psychology"} test.`;
    if (resolve > 0) lines.push({ key: "resolve-psych", text: `Resolve ${resolve}: immune to Psychology until the end of next round. Tell the DM.` });
    if (resilience > 0) lines.push(RESILIENCE(resilience));
  } else if (kind === "death") {
    head = `${who} would die${m.why ? `: ${m.why}` : ""}.`;
    if (resilience > 0) lines.push(RESILIENCE(resilience));
    if (fate > 0) lines.push(FATE(fate));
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

// Is a button still possible? sheet: {fortune, resolve, conditions: {key: level}}; test (for Fortune): {failed,
// fortuneUsed: {reroll, SL}} as the system has it, or null when the roll is gone
export function stillPossible(b, sheet, test) {
  if (!b) return false;
  if (b.action === "reroll") return !!test && pool(sheet, "fortune") > 0 && !!test.failed && !test.fortuneUsed?.reroll;
  if (b.action === "addsl") return !!test && pool(sheet, "fortune") > 0 && !test.fortuneUsed?.SL;
  if (b.action === "resolve") return pool(sheet, "resolve") > 0 && Number(sheet?.conditions?.[b.condition] ?? 0) > 0;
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
