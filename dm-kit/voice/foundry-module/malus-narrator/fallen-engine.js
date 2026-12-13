// Malus Narrator: a PC who falls to Chaos, the pure parts (fallen to Chaos #82 Build 1; brief
// project-files/briefs/fallen-to-chaos.md). No Foundry globals: fallen.js is the glue, tools/test/fallen.test.mjs the test.
//   Core p. 183, "Corruption Limits": more mutations of the body than Toughness Bonus, or more of the mind than
//   Willpower Bonus, and the character has fallen to Chaos: an NPC the GM runs. Core p. 171, "I Deny You!": a
//   Resilience point, spent for good, refuses a rolled mutation.
// Words: a character is NEAR the limit by its counts, FALLING from the moment its own player takes the mutation that
// breaks a limit (flag world.falling), FALLEN once the handover is done (the kept sheet carries world.fallen).
// Campaign-neutral: no scene, actor, player or plot name in this file.
const lc = (s) => String(s ?? "").trim().toLowerCase();
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const firstName = (s) => String(s ?? "").replace(/\s*\(Tutorial\)\s*$/i, "").trim().split(/\s+/)[0] ?? "";

export const BODY = "physical", MIND = "mental";
export const KIND_WORD = { [BODY]: "body", [MIND]: "mind" };
export const TABLE_KEY = { [BODY]: "mutatephys", [MIND]: "mutatemental" };          // the system's table keys
export const TABLE_NAME = { [BODY]: "Physical Corruption Table (Core p. 184)", [MIND]: "Mental Corruption Table (Core p. 185)" };
export const BEFORE = " (before the fall)";
export const FOLDER = "Fallen", SANDBOX_FOLDER = "Fallen (Sandbox)";

// ---------- body or mind (Core p. 183) ----------
// d100 at or under the number is a mutation of the body; an Elf's is always of the mind.
export const SPLIT = { human: 50, dwarf: 5, halfling: 10, elf: 0 };
export function speciesKey(species) {
  const s = lc(species);
  if (!s) return null;
  if (/\belf\b|\belves\b|elf$/.test(s)) return "elf";          // High Elf, Wood Elf
  if (/\bhuman\b/.test(s)) return "human";
  if (/\bdwarf\b/.test(s)) return "dwarf";
  if (/\bhalfling\b/.test(s)) return "halfling";
  return null;
}
// What the line or the DM named: "body" | "physical" -> physical, "mind" | "mental" -> mental, else null.
export function kindWord(w) {
  const s = lc(w);
  return s === "body" || s === "physical" ? BODY : s === "mind" || s === "mental" ? MIND : null;
}
// {kind, rolls: is the d100 rolled, words} or {error}. forced: the kind the DM named on the line.
export function splitKind(species, d100, forced = null) {
  if (forced === BODY || forced === MIND) return { kind: forced, rolls: false, words: `of the ${KIND_WORD[forced]} (the DM named it)` };
  const k = speciesKey(species);
  if (!k) return { error: `the book's body-or-mind split (Core p. 183) lists no "${species || "unknown species"}": the DM names it (> Do: mutate <PC>, body or mind)` };
  if (k === "elf") return { kind: MIND, rolls: false, words: "of the mind (an Elf's always is, Core p. 183)" };
  const n = SPLIT[k], r = num(d100);
  const kind = r >= 1 && r <= n ? BODY : MIND;
  const who = k[0].toUpperCase() + k.slice(1);
  return { kind, rolls: true, words: `${who}: 01-${String(n).padStart(2, "0")} body, else mind (Core p. 183): rolled ${String(r).padStart(2, "0")}, of the ${KIND_WORD[kind]}` };
}

// ---------- the counts ----------
// items: [{type, name, kind (system.mutationType.value), flag (flags.world.mutation)}]; tb, wpb: the sheet's Bonuses now.
// Body = mutation items typed physical + any item flagged world.mutation "physical" (a Creature Trait given by the
// Physical table's "GM's Choice"); mind = typed mental (+ flagged "mental"). A mutation with no type is not guessed.
export function counts({ items = [], tb = 0, wpb = 0 } = {}) {
  let body = 0, mind = 0;
  const untyped = [];
  for (const i of items ?? []) {
    const flag = kindWord(i?.flag) ?? (i?.flag === BODY || i?.flag === MIND ? i.flag : null);
    if (i?.type === "mutation") {
      const k = lc(i.kind);
      if (k === BODY) body++; else if (k === MIND) mind++; else if (flag === BODY) body++; else if (flag === MIND) mind++;
      else untyped.push(String(i.name ?? "a mutation"));
    } else if (flag === BODY) body++; else if (flag === MIND) mind++;
  }
  tb = num(tb); wpb = num(wpb);
  const broken = { body: body > tb, mind: mind > wpb };
  return { body, mind, tb, wpb, bodyLeft: Math.max(0, tb - body), mindLeft: Math.max(0, wpb - mind), broken,
    any: broken.body || broken.mind, has: body + mind + untyped.length > 0, untyped };
}
// The same, read off an actor (or its plain object): items with .type, .system.mutationType.value, .flags.world.mutation.
export function countsOf(actor) {
  const items = [...(actor?.items ?? [])].map((i) => ({ type: i?.type, name: i?.name, kind: i?.system?.mutationType?.value,
    flag: i?.flags?.world?.mutation ?? i?.getFlag?.("world", "mutation") ?? null }));
  const ch = actor?.system?.characteristics ?? {};
  return counts({ items, tb: ch.t?.bonus, wpb: ch.wp?.bonus });
}
export function countsLine(c) {
  const un = c.untyped?.length ? `; ${c.untyped.length} with no type on the item (${c.untyped.join(", ")}): set body or mind on it` : "";
  return `Mutations: body ${c.body} of ${c.tb}, mind ${c.mind} of ${c.wpb}${c.any ? " (OVER a limit, Core p. 183)" : ""}${un}`;
}
const more = (n, of) => (n === 0 ? `no more of the ${of}` : `${n} more of the ${of}`);
// The fair warning, after every mutation a PC takes: to that player (you: true) and to the DM.
export function warnLine(name, c, { you = false } = {}) {
  const who = firstName(name) || "The character";
  if (c.any) {
    return `${who} now has ${c.body} mutation${c.body === 1 ? "" : "s"} of the body (Toughness Bonus ${c.tb}) and ${c.mind} of the mind (Willpower Bonus ${c.wpb}): ` +
      `a limit is broken. ${who} has fallen to Chaos (Core p. 183).`;
  }
  const edge = c.bodyLeft === 0 || c.mindLeft === 0;
  return `${who} now has ${c.body} mutation${c.body === 1 ? "" : "s"} of the body (Toughness Bonus ${c.tb}) and ${c.mind} of the mind (Willpower Bonus ${c.wpb}). ` +
    `${who} can bear ${more(c.bodyLeft, "body")} and ${more(c.mindLeft, "mind")}; one beyond that and ${who} falls to Chaos and is lost to ${you ? "you" : "their player"} ` +
    `(Core p. 183).${edge ? ` ${you ? "You are" : "They are"} one mutation from a limit.` : ""} A Resilience point, spent for good, refuses a rolled mutation ` +
    `("I Deny You!", Core p. 171).`;
}
const ORD = ["zeroth", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth"];
export const ordinal = (n) => ORD[n] ?? `${n}th`;
// Would one more of this kind break the limit, by the Bonuses as they stand? (The real answer is the recount after it
// is on the sheet: a mutation may lower its own Bonus.)
export function wouldFall(c, kind) {
  if (c?.any) return true;                 // a limit is broken already (a Bonus dropped since): any mutation taken is the fall
  return kind === BODY ? c.body + 1 > c.tb : kind === MIND ? c.mind + 1 > c.wpb : false;
}

// ---------- the card ----------
// state (flag world.mutationCard on the PC): {stage: "roll" | "kind" | "name" | "choice" | "denied" | "taken", cause: "corruption" |
// "other", forced, took (Corruption the system already took), owe (Corruption to take off on Take), split: {roll, kind,
// words}, result: {name, uuid, roll, table, text, trait}, falls, counts (after, once taken), fell}
export function cardHtml(state, { name = "", resilience = 0 } = {}) {
  const s = state ?? {}, who = esc(firstName(name) || "The character"), r = s.result ?? null;
  const head = `<p><b>${who}: a mutation</b> (${s.cause === "other" ? "not from Corruption points" : "the Endurance test at the Corruption limit failed, Core p. 183"})</p>`;
  const btn = (act, label, title) => `<button type="button" data-malus-mutation="${act}" title="${esc(title)}">${esc(label)}</button>`;
  const rolled = () => {
    const bits = [];
    if (s.split?.words) bits.push(esc(s.split.words));
    if (r) bits.push(`${esc(r.table ?? "the table")}${r.roll != null ? `: rolled ${esc(r.roll)}` : ""}: <b>${r.link ?? esc(r.name ?? "?")}</b>`);
    return bits.length ? `<p>${bits.join(".<br>")}.</p>` : "";
  };
  const does = r?.does ? `<p><i>${esc(r.does)}</i></p>` : "";
  let body = "";
  if (s.stage === "roll") {
    body = `<p>Only ${who}'s player presses this. It rolls body or mind for the species, then the book's table, in the open.</p>` +
      `<p>${btn("roll", "Roll the mutation", "Core p. 183: body or mind by species, then the Physical or Mental Corruption table")}</p>`;
  } else if (s.stage === "kind") {
    body = `<p>The book's body-or-mind split (Core p. 183) does not list ${who}'s species: the DM names it, and then the roll is yours.</p>`;
  } else if (s.stage === "name") {
    body = rolled() + `<p>The table gives the GM's choice (a Mutation or a Creature Trait): the DM names it, and then the choice below is yours.</p>`;
  } else if (s.stage === "choice") {
    const k = KIND_WORD[s.split?.kind] ?? "body", c = s.before ?? null;
    const n = c ? (s.split?.kind === MIND ? c.mind : c.body) + 1 : null, lim = c ? (s.split?.kind === MIND ? c.wpb : c.tb) : null;
    const fall = s.falls
      ? `<p><b>This is the ${n != null ? ordinal(n) : "next"} of the ${k}${lim != null ? ` (limit ${lim})` : ""}. ${who} would fall to Chaos and be lost to you (Core p. 183).</b></p>`
      : c ? `<p>It would be the ${ordinal(n)} of the ${k} (limit ${lim}): by the Bonuses as they stand ${who} stays yours.</p>` : "";
    const deny = num(resilience) >= 1
      ? btn("deny", "I Deny You! (one Resilience, for good; Core p. 171)", "Spend one Resilience point for good: no mutation, and no Corruption points are lost")
      : `<span class="mm-none">No Resilience left to refuse it.</span>`;
    body = rolled() + does + fall + `<p>${deny} ${btn("take", "Take it", "The mutation goes on the sheet")}</p><p><i>No timer. Only ${who}'s player chooses.</i></p>`;
  } else if (s.stage === "denied") {
    body = rolled() + `<p><b>"I Deny You!"</b> ${who} refuses it: one Resilience point is gone for good, there is no mutation, and no Corruption points are lost (Core p. 171).</p>`;
  } else if (s.stage === "passed") {
    body = `<p>The test was passed after all: the mutation is held off, and no Corruption points are lost (Core p. 183).</p>`;
  } else if (s.stage === "taken") {
    const c = s.counts;
    body = rolled() + `<p><b>Taken.</b> It is on the sheet.${c ? ` ${esc(countsLine(c))}.` : ""}</p>` +
      (s.fell ? `<p><b>${who} has fallen to Chaos (Core p. 183).</b> The last moment is yours to tell; after it, ${who} is the DM's.</p>` : "");
  }
  return `<div class="malus-mutation" data-stage="${esc(s.stage ?? "")}">${head}${body}</div>`;
}

// What the DM is told at each step of the card (one line for its digest; the falling one also trips an alert).
export function dmLine(name, state, c = null) {
  const who = String(name ?? "A PC"), s = state ?? {}, r = s.result?.name ?? "the mutation";
  const tag = "[Mutation, from the DM Helper.]";
  if (s.stage === "roll") return `${tag} ${who}'s player has the mutation card (Roll the mutation). State the cost in one > line and wait: never press, hurry or choose for them (guide/corruption/mutation.md).`;
  if (s.stage === "kind") return `${tag} ${who}'s species is not in the book's body-or-mind split (Core p. 183): name it with "> Do: mutate ${who}, body" or "mind". The player then rolls.`;
  if (s.stage === "name") return `${tag} ${who}'s roll gives the GM's choice on the ${TABLE_NAME[s.split?.kind] ?? "table"}: name a Mutation or Creature Trait from an owned book with "> Do: mutate ${who}, choice <its name>". The player then chooses.`;
  if (s.stage === "choice") return `${tag} ${who} rolled ${r} (of the ${KIND_WORD[s.split?.kind] ?? "body"})${s.falls ? `: taking it would break the limit and ${who} would FALL to Chaos` : ""}. The player chooses "I Deny You!" or "Take it": wait.`;
  if (s.stage === "denied") return `${tag} ${who}'s player spent Resilience: "I Deny You!" (Core p. 171). No mutation, no Corruption lost. Make it a big described moment.`;
  if (s.stage === "taken" && s.fell) return fallingLine(who, c ?? s.counts, r);
  if (s.stage === "taken") return `${tag} ${who} took ${r}. ${c ? warnLine(who, c) : ""}`.trim();
  return "";
}
export function fallingLine(name, c, mutation = "") {
  const who = String(name ?? "A PC");
  const which = c?.broken?.body ? `${c.body} of the body against Toughness Bonus ${c.tb}` : c ? `${c.mind} of the mind against Willpower Bonus ${c.wpb}` : "a limit broken";
  return `[Mutation, from the DM Helper.] ${who} took ${mutation || "a mutation"} and is FALLING to Chaos (${which}; Core p. 183). Tell the table in one out-of-character ` +
    `line, ask ${firstName(who)}'s player for the last moment and stop ("pass" is fine: then tell only what the others see). In your reply after it, write ` +
    `"> Do: fall ${who}": from that line it is your NPC. Until then never act for it (guide/corruption/fall.md).`;
}

// ---------- the handover's refusals ----------
// facts: {exists, type, fallen, isPC, falling: the flag or null, byPlayer: the press was its own player's (or the test
// switch's, on a sandbox copy), counts}. null: the line may run.
export function fallRefusal(f = {}) {
  const who = f.name ?? "that actor";
  if (f.fallen) return `${who} has already fallen: the handover was done`;
  if (f.type !== "character") return `${who} is not a player's character: only a PC falls by this line`;
  if (!f.isPC) return `${who} is nobody's PC here`;
  if (!f.falling) return `${who} is not falling: its own player has not taken a mutation that breaks a limit on the card (Rule Zero: no line and no GM login can do that for them)`;
  if (!f.byPlayer) return `${who}'s falling mark was not made by its own player's press: nothing was changed`;
  if (!f.counts?.any) return `${who}'s sheet no longer breaks a limit (${countsLine(f.counts ?? counts())}): nothing was changed`;
  return null;
}

// ---------- sheet to sheet ----------
const NOT_CARRIED = ["fate", "fortune", "resilience", "resolve"];   // an NPC has them only where an owned book gives them
// The NPC's data, from the character's toObject(). opts: {folder, sandbox, from: the old sheet's id, at}
export function npcData(obj, { folder = null, sandbox = false, from = null, at = null } = {}) {
  const src = JSON.parse(JSON.stringify(obj ?? {}));
  const system = src.system ?? {};
  const status = { ...(system.status ?? {}) };
  for (const k of NOT_CARRIED) delete status[k];
  const details = { ...(system.details ?? {}) };
  delete details.experience;
  const w = { ...(src.flags?.world ?? {}) };
  for (const k of ["tutorialCopy", "tutorialOf", "tutorialPlay", "tutorialClaim", "tutorialMaster", "falling", "fallen", "mutationCard", "fallenRehearsal",
    "buildBin", "sandboxStartSheet", "malusFood", "malusFoodRolled"]) delete w[k];
  w.fallenFrom = from; w.fallenAt = at;
  if (sandbox) w.sandbox = true;
  const name = String(src.name ?? "").replace(/\s*\(Tutorial\)\s*$/i, "");
  const proto = { ...(src.prototypeToken ?? {}), name, actorLink: true };
  return { name, type: "npc", img: src.img, folder, ownership: { default: 0 },
    system: { ...system, status, details }, items: src.items ?? [], effects: src.effects ?? [],
    prototypeToken: proto, flags: { ...(src.flags ?? {}), core: noSheet(src.flags?.core), world: w } };
}
// a character's chosen sheet class would not draw an NPC: the NPC sheet takes the system's own
const noSheet = (core) => { const c = { ...(core ?? {}) }; delete c.sheetClass; return c; };
// What the comparison reads off a sheet: every characteristic's total, Wounds, Move, each skill's total.
export function sheetFacts(actor) {
  const ch = actor?.system?.characteristics ?? {}, st = actor?.system?.status ?? {};
  const chars = Object.fromEntries(Object.keys(ch).map((k) => [k, num(ch[k]?.value)]));
  const skills = {};
  for (const i of actor?.items ?? []) {
    if (i?.type !== "skill") continue;
    const t = Number(i.system?.total?.value);
    skills[i.name] = Number.isFinite(t) ? t : num(ch[i.system?.characteristic?.value]?.value) + num(i.system?.advances?.value);
  }
  return { chars, wounds: { value: num(st.wounds?.value), max: num(st.wounds?.max) }, move: num(actor?.system?.details?.move?.value),
    corruption: num(st.corruption?.value), skills, items: [...(actor?.items ?? [])].length };
}
// The differences between two sheets' facts, in words; [] when they match.
export function compare(a, b) {
  const out = [];
  for (const k of new Set([...Object.keys(a?.chars ?? {}), ...Object.keys(b?.chars ?? {})])) {
    if (a.chars[k] !== b.chars[k]) out.push(`${k.toUpperCase()} ${a.chars[k] ?? "none"} -> ${b.chars[k] ?? "none"}`);
  }
  if (a.wounds.value !== b.wounds.value || a.wounds.max !== b.wounds.max) out.push(`Wounds ${a.wounds.value}/${a.wounds.max} -> ${b.wounds.value}/${b.wounds.max}`);
  if (a.move !== b.move) out.push(`Move ${a.move} -> ${b.move}`);
  if (a.corruption !== b.corruption) out.push(`Corruption ${a.corruption} -> ${b.corruption}`);
  if (a.items !== b.items) out.push(`${a.items} items -> ${b.items}`);
  for (const k of new Set([...Object.keys(a?.skills ?? {}), ...Object.keys(b?.skills ?? {})])) {
    if (a.skills[k] !== b.skills[k]) out.push(`${k} ${a.skills[k] ?? "none"} -> ${b.skills[k] ?? "none"}`);
  }
  return out;
}

// The kept sheet's update at the handover. users: the world's users as [{id, isGM}]. Every player's access is none.
export function keptPatch(obj, { folder, users = [], record }) {
  const own = { default: 0 };
  for (const [id, lvl] of Object.entries(obj?.ownership ?? {})) if (id !== "default") own[id] = users.find((u) => u.id === id)?.isGM ? lvl : 0;
  for (const u of users) if (!u.isGM && !(u.id in own)) own[u.id] = 0;
  return { name: `${obj?.name ?? ""}${BEFORE}`, folder, ownership: own, "flags.world.fallen": record };
}
// And back (the undo): the name, folder and owners it had.
export function undoPatch(record) {
  const own = { default: 0, ...(record?.ownership ?? {}) };
  return { name: record?.name, folder: record?.folder ?? null, ownership: own, "flags.world.-=fallen": null };
}

// ---------- what hangs on the character (listed for the DM, never settled by code) ----------
// who: {id, name}; data: {ledger: the wage ledger, accounts: the accounts list, watches, papers: [{name, holders}], light}
export function hangs(who, { ledger = [], accounts = [], watches = [], papers = [], light = false } = {}) {
  const f = lc(firstName(who?.name)), full = lc(String(who?.name ?? "").replace(/\s*\(Tutorial\)\s*$/i, ""));
  const mine = (s) => { const x = lc(String(s ?? "").replace(/\s*\(Tutorial\)\s*$/i, "")); return !!x && (x === full || x === f || lc(firstName(x)) === f); };
  const out = [];
  for (const h of ledger ?? []) if (h?.status === "employed" && mine(h.employer)) out.push(`employs ${h.name}${h.id ? ` (${h.id})` : ""} on wages`);
  for (const e of accounts ?? []) if (e?.state !== "closed" && (mine(e.pc) || mine(e.who))) out.push(`open ${e.kind ?? "account"}: ${String(e.text ?? e.item ?? "").slice(0, 120)}${e.id ? ` [${e.id}]` : ""}`);
  for (const p of papers ?? []) if ((p?.holders ?? []).some(mine)) out.push(`holds the handout "${p.name}"`);
  if (light) out.push("carries a lit light");
  for (const w of watches ?? []) {
    if (w?.spent) continue;
    const text = lc(JSON.stringify(w));
    if ((who?.id && text.includes(lc(who.id))) || (full && text.includes(`"${full}"`))) out.push(`watch ${w.id ?? "?"}${w.label ? ` "${w.label}"` : ""} is set on it`);
  }
  return out;
}

// The reminder while a fallen has no NPC card: cards = [{actor, name, status}] (the bridge's /looks), or null when the
// bridge is not running (then nothing is said). npcs: [{name, dead}] the NPC sheets made by a fall, in this space.
export function reminders(npcs, cards) {
  if (!cards) return [];
  const names = new Set();
  for (const c of cards) { names.add(lc(c?.actor)); names.add(lc(c?.name)); }
  return (npcs ?? []).filter((n) => !n.dead && !names.has(lc(n.name)))
    .map((n) => `Fallen: ${n.name} has no card (write its [card] with actor: ${n.name}; guide/corruption/fall.md)`);
}
