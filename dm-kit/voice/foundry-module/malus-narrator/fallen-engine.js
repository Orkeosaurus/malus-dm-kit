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

// Under a mutation of the body that was taken (#181): does it show? Drawn only in its own player's window, so no other
// player learns that there is anything to hide. on: true, false, or null while the player has not said.
export function showsHtml(mutation, on) {
  const m = esc(mutation), btn = (yes, label, title) => `<button type="button" data-malus-shows="${yes ? "yes" : "no"}"${on === yes ? " disabled" : ""} title="${esc(title)}">${label}</button>`;
  const now = on === true ? `<b>${m} shows.</b> Anyone who looks can see it, and your picture changes once a new one is drawn.`
    : on === false ? `<b>You hide ${m}.</b> In the story nobody knows of it, and the DM is told so.`
    : `<b>Does ${m} show?</b> Until you say, your picture stays as it is.`;
  return `<div class="mm-shows"><p>${now}</p><p>${btn(true, "It shows", "People can see it: your portrait and token are to change")} ${btn(false, "I hide it", "Nobody in the story knows of it, and your picture stays")}</p>` +
    `<p><i>Only you see this. You can change it here at any time.</i></p></div>`;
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
  return { name: `${obj?.name ?? ""}${BEFORE}`, folder, ownership: own, "flags.world.fallen": record };
}
// And back (the undo): the name, folder and owners it had.
export function undoPatch(record) {
  const own = { default: 0, ...(record?.ownership ?? {}) };
  return { name: record?.name, folder: record?.folder ?? null, ownership: own };   // the fallen mark comes off by unsetFlag (fallen.js undo)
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

// The reminders while a fallen has no NPC card and no clock. cards = [{actor, name, status}] (the bridge's /looks), or
// null when the bridge is not running (then nothing is said of cards). npcs: [{name, id, dead, caught}] the NPC sheets
// made by a fall, in this space. clocks (Build 2): the space's offstage clocks, or undefined when not asked: a fallen
// who is not dead (its sheet or its card) and not marked caught needs one clock tied to it (decision 11).
export function reminders(npcs, cards, clocks) {
  const names = new Set(), deadCards = new Set();
  for (const c of cards ?? []) {
    names.add(lc(c?.actor)); names.add(lc(c?.name));
    if (lc(c?.status) === "dead") { deadCards.add(lc(c?.actor)); deadCards.add(lc(c?.name)); }
  }
  const out = [];
  for (const n of npcs ?? []) {
    const dead = !!n.dead || deadCards.has(lc(n.name));
    if (dead) continue;
    if (cards && !names.has(lc(n.name))) out.push(`Fallen: ${n.name} has no card (write its [card] with actor: ${n.name}; guide/corruption/fall.md)`);
    if (clocks && !n.caught && !clocks.some((c) => clockIsOf(c, n))) {
      out.push(`Fallen: ${n.name} has no clock (one that got away: offstage add with fallen: "${n.name}"; caught, not dead: fallen {op: "caught", who}; guide/corruption/hook.md)`);
    }
  }
  return out;
}

// ---------- the fallen's clock (Build 2; decisions 11 and 12) ----------
export const CLOCK_SOURCE = "fallen PC (Core p. 183)";
export const clockIsOf = (c, npc) => !!c?.fallen && ((npc?.id && c.fallenActor === npc.id) || lc(c.fallen) === lc(npc?.name));
// A fallen's clock: three to five steps, each with a trace the party could find. null when it is fine.
export function clockError(c) {
  if (!c?.fallen) return null;
  const steps = c.steps ?? [];
  if (steps.length < 3 || steps.length > 5) return `a fallen's clock has three to five steps (this one has ${steps.length}); the last is the one where it crosses the party's path`;
  const bare = steps.map((s, i) => (String(s?.trace ?? "").trim() ? null : i + 1)).filter(Boolean);
  if (bare.length) return `every step of a fallen's clock leaves a trace the party could find (step ${bare.join(", ")} has none)`;
  return null;
}
// The LAST step is held until that player owns a new PC. hasPC: does the login named in lastWaitsFor own one now.
export function lastHeld(c, hasPC) {
  if (!c?.lastWaitsFor || c.finished) return false;
  const n = c.steps?.length || Number(c.size) || 0;
  return n > 0 && (c.done ?? 0) >= n - 1 && !hasPC;
}
export const heldWords = (c) => `waiting for ${c.lastWaitsFor}'s new character (its last step, the meeting, is held until then)`;

// ---------- a hireling taken over (Build 2; decision 6, Core p. 309) ----------
// Fate, Resilience and the Extra Points to spread between them, as a new character of the species gets at creation:
// the Attributes Table, Core p. 33; the Gnome's from Rough Nights and Hard Days ("Gnomes", its Attributes table).
export const ATTRS = {
  human: { fate: 2, resilience: 1, extra: 3, book: "Core p. 33" }, dwarf: { fate: 0, resilience: 2, extra: 2, book: "Core p. 33" },
  halfling: { fate: 0, resilience: 2, extra: 3, book: "Core p. 33" }, elf: { fate: 0, resilience: 0, extra: 2, book: "Core p. 33" },
  gnome: { fate: 2, resilience: 0, extra: 2, book: "Rough Nights and Hard Days, Gnomes" },
};
export const attrsKey = (species) => (/\bgnome\b/.test(lc(species)) ? "gnome" : speciesKey(species));
const whole = (v) => v !== undefined && v !== null && v !== "" && Number.isInteger(Number(v)) && Number(v) >= 0;
// o: {extraFate, extraResilience} (how the player places the Extra Points) or, for a species no owned table lists,
// {fate, resilience} (the totals the DM reads from an owned book). -> {fate, resilience, words} | {ask} | {error}
export function takeoverPoints(species, o = {}) {
  const k = attrsKey(species), t = k ? ATTRS[k] : null;
  if (!t) {
    if (whole(o.fate) && whole(o.resilience)) return { fate: Number(o.fate), resilience: Number(o.resilience), words: `Fate ${Number(o.fate)}, Resilience ${Number(o.resilience)} (named by the DM: no owned Attributes table lists "${species || "its species"}")` };
    return { error: `no owned Attributes table lists "${species || "an unknown species"}": give fate and resilience, the totals a new character of that species starts with, from an owned book` };
  }
  const who = k[0].toUpperCase() + k.slice(1);
  const start = `a new ${who} starts with Fate ${t.fate}, Resilience ${t.resilience} and ${t.extra} Extra Points to spread between them (${t.book})`;
  if (!whole(o.extraFate) || !whole(o.extraResilience)) return { ask: `Ask the player how they place the ${t.extra} Extra Points: ${start}. Then run it again with extraFate and extraResilience (they add up to ${t.extra}). The choice is the player's, never yours` };
  const ef = Number(o.extraFate), er = Number(o.extraResilience);
  if (ef + er !== t.extra) return { error: `extraFate ${ef} + extraResilience ${er} is not ${t.extra}: ${start}` };
  return { fate: t.fate + ef, resilience: t.resilience + er, words: `Fate ${t.fate + ef}, Resilience ${t.resilience + er} (${who}: ${t.fate} and ${t.resilience}, the ${t.extra} Extra Points placed ${ef} and ${er} by the player; ${t.book})` };
}
// f: {found, type, fallen: made by a fall, player: the login found, hasPC: that login has a PC here, employed: on the
// party's wages}. null: the takeover may run.
export function takeoverRefusal(f = {}) {
  const who = f.name ?? "that actor";
  if (!f.found) return `no NPC called "${f.asked ?? ""}" here`;
  if (f.type === "character") return `${who} is a character sheet already: only an NPC hireling is taken over`;
  if (f.fallen) return `${who} fell to Chaos: a fallen is never returned to a player (Core p. 183)`;
  if (!f.player) return `no player login called "${f.askedPlayer ?? ""}"`;
  if (f.hasPC) return `${f.player} has a character already: a hireling is taken over only by a player with none`;
  if (!f.employed) return `${who} is not on the party's wages: a player takes over a hireling the party already has (Core p. 309; wages {op: "employ"} first if the party did hire them)`;
  return null;
}
// The character's data, from the hireling's toObject(). opts: {folder, owner: the player's user id (null for the PC
// played from the Gamemaster window), sandbox, from: the NPC sheet's id, at, fate, resilience}
export function pcData(obj, { folder = null, owner = null, sandbox = false, from = null, at = null, fate = 0, resilience = 0 } = {}) {
  const src = JSON.parse(JSON.stringify(obj ?? {}));
  const system = src.system ?? {};
  const status = { ...(system.status ?? {}), fate: { value: num(fate) }, fortune: { value: num(fate) }, resilience: { value: num(resilience) }, resolve: { value: num(resilience) } };
  const details = { ...(system.details ?? {}), experience: { total: 0, spent: 0, current: 0 } };
  const w = { ...(src.flags?.world ?? {}) };
  for (const k of ["buildBin", "sandboxStartSheet", "malusState", "fallenFrom", "fallenAt"]) delete w[k];
  w.takenOver = { from, at };
  if (sandbox) w.sandbox = true;
  const proto = { ...(src.prototypeToken ?? {}), name: src.name, actorLink: true };
  return { name: src.name, type: "character", img: src.img, folder, ownership: { default: 0, ...(owner ? { [owner]: 3 } : {}) },
    system: { ...system, status, details }, items: src.items ?? [], effects: src.effects ?? [],
    prototypeToken: proto, flags: { ...(src.flags ?? {}), core: noSheet(src.flags?.core), world: w } };
}

// ---------- the fallen's own mutations (Build 2; decision 12) ----------
// f: {fallenNpc: an NPC sheet made by a fall, kind: physical | mental | null, choice, pending: the kind a GM's choice
// row waits on, or null}. null: the roll (or the named choice) may go on the sheet.
export function fallenMutateRefusal(f = {}) {
  const who = f.name ?? "that actor";
  if (!f.fallenNpc) return `${who} is not a player's character nor a fallen one: the mutation card is a PC's, and only a fallen PC's NPC sheet mutates by this line (other NPCs' Corruption is not built)`;
  if (f.kind !== BODY && f.kind !== MIND) return `name the table: "> Do: mutate ${who}, body" or ", mind" (a fallen's later mutation comes only from a clock step that says it changes, by the book's table)`;
  if (f.choice && f.pending !== f.kind) return `no roll of ${who}'s waits for a GM's choice of the ${KIND_WORD[f.kind]}: roll first with "> Do: mutate ${who}, ${KIND_WORD[f.kind]}"`;
  return null;
}
