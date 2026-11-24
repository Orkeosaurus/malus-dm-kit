// The stat block trial's plan and verdict, as pure code (adventure loader Build 1; brief
// project-files/briefs/adventure-loader.md, section 3, "First thing the build proves"). The PC step's script,
// dm-kit/build-test/adventure-loader/trial.mjs, reads the world; this module decides what goes in the change files
// and what the read-back means, so node --test can try both without Foundry (tools/test/adventure-trial.test.mjs).
//
//   node tools/adventure/trial.mjs files --probe <probe.json> [--day YYYY-MM-DD] [--round N] [--write]
//
// In the cloud, after the PC step's index step: with compendium-index.json and compendium-details.json staged into
// tools/adventure/ and probe.json in scratch, it writes the trial's change files into world-changes/ (linted, then
// committed like every change file; the PC step runs them). They hold made-up numbers and the names of Core entries,
// never a bestiary's numbers. Without --write it prints what it would write. A trial run again after a fix is a new
// round, `--round 2`: its files are new names ("<day>-r2-adventure-loader-trial-..."), so World CLI skips no step a
// round before already did on a sheet that has since gone to the bin.
//
// The trial: four made-up sheets on the Core "Human", flagged as the sandbox's, in the Actor folder
// "Adventure loader trial" > "Ladder". A: every printed item imported from the compendium. B: every item made from
// the compendium entry's own data. C: Wounds the Core sum does not give, with the sheet's own sum switched off.
// D: an item that may ask a question when made (a creation script), made from data: a hang there is the finding the
// brief allows ("needs a hand on the sheet"), not a failure. The items come from the index (names read, never
// guessed): a trait with a rating, a grouped skill, a specialisation made from the Core's blank grouped entry (a
// made-up one, as "Lore (Reikland)" is made from "Lore ()"), a talent with an effect, a weapon, a plain trapping, and
// the base's own trait and skill given new values. GENERIC: it knows no adventure.
import { existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ALIASES_FILE, CHARS, DETAILS_FILE, INDEX_FILE, KEYS, LOADER_VERSION, ROOT, cli, loadIndex, lookup, pick, readJson, tryJson } from "./pack.mjs";
import { matchCast } from "./match.mjs";
import { buildChange, finalName, wayFor, woundsByFormula } from "./build-change.mjs";

export const TITLE = "Adventure loader trial", FOLDER = TITLE, SUB = "Ladder";
export const THREAD = "Build the adventure loader";
export const SHEETS = { a: "Trial sheet A (import)", b: "Trial sheet B (data)", c: "Trial sheet C (wounds)", d: "Trial sheet D (asks)" };
// A later round's sheets carry its number ("Trial sheet A r2 (import)"), so each round's tidy finds its own in the bin.
export const sheetsFor = (day) => { const r = /-r(\d+)$/.exec(day)?.[1]; return r ? Object.fromEntries(Object.entries(SHEETS).map(([k, n]) => [k, n.replace(/ \(/, ` r${r} (`)])) : SHEETS; };
const WHAT = { a: "import", b: "data", c: "wounds", d: "asks" };
export const PLAIN = "Trial tally stick";                  // a trapping no compendium has: made plain
export const BLANK_SPEC = "Trial Ladder";                  // a specialisation no compendium has: made from the blank entry
const WHY = {
  a: "Stat block trial A: a made-up block on the Core Human, every printed item imported from the compendium",
  b: "Stat block trial B: the same block, every printed item made from the compendium entry's own data",
  c: "Stat block trial C: Wounds the Core sum does not give, set by hand with the sheet's own sum switched off",
  d: "Stat block trial D, the probe: an item that may ask a question when made (a creation script), made from data; a hang here is the finding the brief allows",
};
export const fileName = (day, what) => `${day}-adventure-loader-trial-${what}.json`;

// methods.json with what the probe read from World CLI's own answers in place of the guesses
export function withProbe(methods, probe) {
  const m = JSON.parse(JSON.stringify(methods));
  if (probe?.check) m.check = probe.check;
  if (probe?.data) m.data = { system: probe.data.system, effects: probe.data.effects };
  // the probe's switch only where it saw a yes/no there (round 1 took a leftover flag at null, and Wounds stayed summed)
  const seen = (probe?.autoCalc ?? []).find((x) => x.path === probe?.woundsSwitch);
  if (probe?.woundsSwitch && typeof seen?.value === "boolean") m.wounds = { autoCalc: probe.woundsSwitch };
  return m;
}

const it = (printed, name, spec, value) => ({ printed, name, ...(spec ? { spec } : {}), ...(value !== undefined ? { value: String(value) } : {}) });
const split = (n) => { const m = /^(.+?) \((.+)\)$/.exec(n); return m ? [m[1], m[2]] : [n, null]; };
const blankBase = (n) => n.replace(/\s*\(\s*\)$/, "");

// a trait's rating as some owned bestiary entry writes it ("+7", "2"), or null when none carries one
export function ratingOf(index, name) {
  for (const p of Object.values(index.packs ?? {})) {
    if (p.type !== "Actor") continue;
    for (const e of p.entries ?? []) for (const [n, t, spec] of e.items ?? []) if (n === name && t === "trait" && /^\+?\d+$/.test(spec)) return spec;
  }
  return null;
}

// The items, from the index: what the Core Human carries, and Core entries it does not.
export function pickItems(index) {
  const humanHit = pick(lookup(index, "Human", { doc: "Actor" }).filter((h) => h.module === "wfrp4e-core"));
  if (!humanHit) throw new Error('no Core "Human" in the index');
  const human = humanHit.entry;
  if (!human.ch || !human.items) throw new Error('the index has no details for the Core "Human" (run the index step again, and stage its details)');
  const onHuman = new Set(human.items.map(([n]) => n));
  const core = Object.entries(index.packs).filter(([, p]) => p.module === "wfrp4e-core" && p.type === "Item").flatMap(([pack, p]) => p.entries.map((e) => ({ ...e, pack })));
  const count = new Map();
  for (const e of core) count.set(e.n, (count.get(e.n) ?? 0) + 1);
  const free = (e) => !onHuman.has(e.n) && count.get(e.n) === 1;
  const first = (pred, prefer = []) => prefer.map((n) => core.find((e) => e.n === n && pred(e))).find(Boolean) ?? core.filter(pred).sort((a, b) => a.n.localeCompare(b.n))[0] ?? null;
  const notes = [];
  const pickOr = (what, e) => { if (!e) notes.push(`no ${what} in the Core packs: left out`); return e; };
  if (core.some((e) => e.n === PLAIN || e.n === `${PLAIN}s`)) throw new Error(`"${PLAIN}" is in the Core packs: pick another made-up trapping`);
  // the base's own: its rated trait (Weapon first, the one every block prints) and a skill no other entry specialises
  const ratedTraits = human.items.filter(([, t, spec]) => t === "trait" && /^\+?\d+$/.test(spec));
  const plainSkills = human.items.filter(([n, t]) => t === "skill" && core.some((e) => e.n === n && e.c) && !core.some((e) => e.t === "skill" && e.n.startsWith(`${n} (`)));
  const blank = pickOr("blank grouped skill", first((e) => e.t === "skill" && free(e) && !e.ask && e.c && /^.+? \(\s*\)$/.test(e.n), ["Lore ()"]));
  if (blank && core.some((e) => e.n === `${blankBase(blank.n)} (${BLANK_SPEC})`)) throw new Error(`"${blankBase(blank.n)} (${BLANK_SPEC})" is in the Core packs: pick another made-up specialisation`);
  return {
    human, humanPack: humanHit.pack, notes,
    baseTrait: ratedTraits.find(([n]) => n === "Weapon") ?? ratedTraits[0] ?? null,
    baseSkill: plainSkills.find(([, , , adv]) => adv > 0) ?? ["Cool", "Dodge", "Perception"].map((n) => plainSkills.find(([m]) => m === n)).find(Boolean) ?? plainSkills[0] ?? null,
    grouped: pickOr("grouped skill", first((e) => e.t === "skill" && free(e) && !e.ask && /\(\s*[^\s)][^)]*\)$/.test(e.n) && e.c, ["Lore (Reikland)", "Lore (History)"])),
    blank,
    talent: pickOr("talent with an effect and no question", first((e) => e.t === "talent" && free(e) && e.e && !e.ask, ["Very Strong", "Hardy"])),
    weapon: pickOr("plain weapon", first((e) => e.t === "weapon" && free(e) && !e.e && !e.ask, ["Dagger"])),
    trait: pickOr("trait with a rating", first((e) => e.t === "trait" && free(e) && !e.ask && !!ratingOf(index, e.n), ["Armour"])),
    asks: pickOr("talent that asks a question", first((e) => e.t === "talent" && free(e) && e.e && e.ask, ["Acute Sense"])),
  };
}

// The made-up block's numbers: none is the Human's, so the trial's files carry no bestiary's numbers. W is worked out.
export const NUMBERS = { m: 5, ws: 35, bs: 33, s: 37, t: 34, i: 32, ag: 31, dex: 29, int: 28, wp: 36, fel: 27, w: null };

// One sheet's made-up block, as find.py would give it: the made-up numbers, and its lists.
export function blockFor(k, pk, index, sheets = SHEETS) {
  const numbers = { ...NUMBERS };
  // the order the steps run in: the talent with an effect last, so a hang there keeps no other item from being tried
  const lists = { trappings: [], skills: [], traits: [], talents: [] };
  const skills = Object.values(index.packs).flatMap((p) => (p.type === "Item" ? p.entries : [])).filter((e) => e.t === "skill");
  const chOf = (n) => skills.find((e) => e.n === n)?.c ?? skills.find((e) => e.n === split(n)[0])?.c;
  const skill = (n, extra) => { const [b, s] = split(n); const v = numbers[chOf(n)] + extra; return it(`${n} ${v}`, b, s, v); };
  const plus = (spec) => (/^\+/.test(spec) ? "+" : "");
  if (pk.baseTrait) {
    const [n, , spec] = pk.baseTrait;
    const v = `${plus(spec)}9`;
    lists.traits.push(it(`${n} ${v}`, n, null, v));
  }
  if (k === "a" || k === "b") {
    if (pk.baseSkill) lists.skills.push(skill(pk.baseSkill[0], 12));
    if (pk.grouped) lists.skills.push(skill(pk.grouped.n, 10));
    if (pk.blank) { const b = blankBase(pk.blank.n), v = numbers[pk.blank.c] + 8; lists.skills.push(it(`${b} (${BLANK_SPEC}) ${v}`, b, BLANK_SPEC, v)); }
    if (pk.trait) { const v = `${plus(ratingOf(index, pk.trait.n) ?? "")}2`; lists.traits.push(it(`${pk.trait.n} ${v}`, pk.trait.n, null, v)); }
    if (pk.talent) lists.talents.push(it(pk.talent.n, ...split(pk.talent.n)));
    if (pk.weapon) lists.trappings.push(it(pk.weapon.n, pk.weapon.n));
    lists.trappings.push(it(`2 ${PLAIN}s`, `${PLAIN}s`));
  }
  if (k === "d" && pk.asks) lists.talents.push(it(pk.asks.n, ...split(pk.asks.n)));
  const line = { a: 10, b: 30, c: 50, d: 70 }[k];
  return { line, page: 1, name: sheets[k], numbers, lists, end_line: line + 10, problems: [] };
}

// The trial's change files: [{ name, change }], and what each sheet should look like after.
export function trialChanges({ index, methods, day, aliases = {} }) {
  const pk = pickItems(index), S = sheetsFor(day);
  const pack = { slug: "adventure-loader-trial", title: TITLE, loader: LOADER_VERSION };
  const ways = { a: { ...methods.items, found: "import" }, b: { ...methods.items, found: "data" }, c: { ...methods.items }, d: { ...methods.items, asks: "data" } };
  const files = [], expected = {};
  for (const k of ["a", "b", "c", "d"]) {
    if (k === "d" && !pk.asks) continue;
    const blk = blockFor(k, pk, index, S);
    const rec = { name: S[k].replace(/ \(.*\)$/, ""), actorName: S[k], card: null, count: 1, block: { lines: [blk.line, blk.end_line], page: 1 },
      actor: { how: "book block", base: { pack: pk.humanPack, name: "Human" } }, folder: `${FOLDER}/${SUB}` };
    const { cast, report } = matchCast([rec], { blocks: [blk] }, index, { aliases });
    if (report.problems.length) throw new Error(`match: ${report.problems.join("; ")}`);
    const r = cast[0];
    const m = { ...methods, trial: { date: day.slice(0, 10), note: "trial run" }, items: ways[k], byKind: {} };
    const made = (r.actor.items ?? []).filter((x) => !x.skip && (x.from || x.make) && !(x.asks && m.items.asks === "hand"));
    const sum = woundsByFormula(blk.numbers, made);
    r.actor.numbers = { ...r.actor.numbers, w: k === "c" ? sum + 3 : sum };
    const { change, gaps, problems } = buildChange({ pack, cast: [r], index, methods: m, date: day, thread: THREAD, trial: true,
      flags: { sandbox: true, adventureLoaderTrial: true }, folders: [FOLDER, SUB] });
    if (problems.length) throw new Error(`build-change: ${problems.join("; ")}`);
    change.why = WHY[k];
    change.notes = `Written by node tools/adventure/trial.mjs files${gaps.length ? `; not made: ${gaps.map((g) => `${g.item} (${g.kind})`).join(", ")}` : ""}.`;
    const name = fileName(day, `${k}-${WHAT[k]}`);
    files.push({ name, change });
    expected[k] = { sheet: S[k], file: name, numbers: r.actor.numbers, items: r.actor.items, base: pk.human.items, methods: { items: m.items, byKind: m.byKind }, gaps };
  }
  const tidy = tidyChange(Object.values(expected).map((e) => e.sheet), files[0]?.change.worldCli);
  files.push({ name: fileName(day, "tidy"), change: tidy });
  const picked = { baseTrait: pk.baseTrait?.[0] ?? null, baseSkill: pk.baseSkill?.[0] ?? null,
    ...Object.fromEntries(["grouped", "talent", "weapon", "trait", "asks"].map((x) => [x, pk[x]?.n ?? null])),
    blank: pk.blank ? `${blankBase(pk.blank.n)} (${BLANK_SPEC}), from "${pk.blank.n}"` : null, plain: PLAIN };
  return { files, expected, picked, notes: pk.notes };
}

// ---------- the verdict

const HUNG = (e) => /TIMEOUT|EXEC_ENDED|DISCONNECTED|DAEMON_UNAVAILABLE/.test(String(e?.code ?? "")) || /timed? ?out/i.test(String(e?.message ?? ""));
const ALARM = (e) => e?.code === "INTERNAL_ERROR" && (e.details?.paths || e.details?.fields);
export const stateOf = (s) => (!s ? "not run" : ["done", "skipped", "read"].includes(s.status) ? "clean" : ALARM(s.error) ? "false alarm?" : HUNG(s.error) ? "hung" : s.status ?? "not run");

// What one printed item should look like on the sheet, and whether it does.
export function itemVerdict(rec, sheet) {
  const name = finalName(rec);
  const got = sheet.items.filter((i) => i.name === name && (rec.make || !rec.type || i.type === rec.type));
  if (got.length !== 1) return { ok: false, why: got.length ? `${got.length} items named "${name}"` : `"${name}" is not on the sheet` };
  const g = got[0];
  if (rec.kind === "skill" && rec.total !== undefined && rec.characteristic && g.adv !== rec.total - (sheet.numbers[rec.characteristic] ?? NaN))
    return { ok: false, why: `"${name}" has ${g.adv} advances, the book's total ${rec.total} needs ${rec.total - sheet.numbers[rec.characteristic]}` };
  if (rec.kind === "trait" && rec.spec !== undefined && g.spec.replace(/^\+/, "") !== String(rec.spec).replace(/^\+/, "")) return { ok: false, why: `"${name}" rating is "${g.spec}", the book's "${rec.spec}"` };
  if (rec.kind === "talent" && rec.times !== undefined && g.adv !== rec.times) return { ok: false, why: `"${name}" taken ${g.adv} times, the book's ${rec.times}` };
  if (rec.qty && g.qty !== rec.qty) return { ok: false, why: `"${name}" quantity ${g.qty}, the book's ${rec.qty}` };
  if (rec.effects && !g.effects) return { ok: false, why: `"${name}" came without its effect` };
  return { ok: true };
}

// expected: trialChanges().expected; readback: { sheets: [{ name, binned, folder, numbers, items: [{ name, type, spec,
// adv, qty, effects }], autoCalc }], windows }; runs: { <file name>: the last "run" report, or null }; probe: index's.
export function judge({ expected, readback, runs, probe, methods, day }) {
  const before = new Set((probe?.windowsBefore ?? []).map((w) => `${w.kind}|${w.title}`));
  const newWindows = (readback.windows ?? []).filter((w) => !before.has(`${w.kind}|${w.title}`) && /dialog|prompt|choice/i.test(`${w.kind} ${w.title}`));
  const results = [], rows = [], kinds = {};
  const res = (what, verdict, text) => results.push({ what, verdict, text });
  for (const [k, e] of Object.entries(expected)) {
    const label = `sheet ${k.toUpperCase()}`;
    const run = runs[e.file] ?? null;
    const sheet = readback.sheets.find((s) => s.name === e.sheet && !s.binned);
    const steps = (run?.steps ?? []).filter((s) => s.kind === "command" || s.kind === "remove").map((s) => ({ id: s.id, state: stateOf(s), error: s.error ? `${s.error.code ?? ""} ${s.error.message ?? ""}`.trim() : null }));
    const bad = steps.filter((s) => s.state !== "clean");
    if (!run) { res(label, "NOT RUN", `${e.file} has no run report`); rows.push({ sheet: k, ok: false, notRun: true }); continue; }
    if (!sheet) { res(label, k === "d" ? "FINDING" : "FAIL", `"${e.sheet}" is not in the world${bad.length ? ` (${bad.map((s) => `${s.id} ${s.state}`).join(", ")})` : ""}`); rows.push({ sheet: k, ok: false, steps }); continue; }
    const numbersWrong = KEYS.filter((x) => e.numbers[x] !== null && sheet.numbers[x] !== e.numbers[x]).map((x) => `${x.toUpperCase()} ${sheet.numbers[x]} not ${e.numbers[x]}`);
    const failedNotes = new Set(steps.filter((s) => s.state !== "clean").map((s) => s.id));
    const items = [];
    for (const rec of e.items) {
      const way = wayFor(rec, e.methods);
      if (rec.skip) continue;
      if (!way || way === "hand") { items.push({ printed: rec.printed, kind: rec.kind, way: way ?? "gap", ok: null }); continue; }
      const mine = (run.steps ?? []).filter((s) => s.note === rec.printed || s.note?.startsWith(`${rec.printed}: `));
      if (!mine.length && !rec.onBase) { items.push({ printed: rec.printed, kind: rec.kind, way, ok: null, why: "not reached: the run stopped before it" }); continue; }
      const v = itemVerdict(rec, sheet);
      const stepFailed = mine.some((s) => failedNotes.has(s.id));
      const ok = v.ok && !stepFailed;
      items.push({ printed: rec.printed, kind: rec.kind, way, ok, why: stepFailed ? `its step did not finish clean (${mine.filter((s) => failedNotes.has(s.id)).map((s) => s.state ?? stateOf(s)).join(", ")})` : v.why ?? null });
      const key = rec.make ? "plain" : rec.onBase ? `base ${rec.kind}` : rec.asks ? "asks" : rec.kind;   // the asking item is D's probe alone
      kinds[key] ??= {};
      kinds[key][way] = (kinds[key][way] ?? true) && ok;
    }
    const printed = new Set(e.items.filter((x) => !x.skip).flatMap((x) => [x.name, finalName(x), x.baseItem].filter(Boolean)));
    const leftovers = e.base.filter(([n, t]) => !printed.has(n) && sheet.items.some((i) => i.name === n && i.type === t && (t !== "skill" || i.adv > 0)));
    const checks = run.checks ?? [];
    const checkOk = checks.length > 0 && checks.every((c) => c.ok);
    const ok = !!run.ok && !bad.length && !numbersWrong.length && items.every((x) => x.ok !== false) && !leftovers.length;
    rows.push({ sheet: k, file: e.file, ok, runOk: !!run.ok, stoppedAt: run.stoppedAt ?? null, steps, numbersWrong, items, leftovers: leftovers.map(([n, t]) => `${t} ${n}`), checks });
    res(label, ok ? "PASS" : k === "d" ? "FINDING" : "FAIL", [
      `${run.ok ? "ran clean" : `stopped at ${run.stoppedAt}`}${bad.length ? ` (${bad.map((s) => `${s.id} ${s.state}${s.error ? `: ${s.error.slice(0, 120)}` : ""}`).join("; ")})` : ""}`,
      numbersWrong.length ? `numbers: ${numbersWrong.join(", ")}` : "every number equals the block's",
      `items: ${items.map((x) => `${x.printed} [${x.way}] ${x.ok === null ? (x.why ?? "not made (gap)") : x.ok ? "right" : `WRONG (${x.why})`}`).join("; ") || "none"}`,
      leftovers.length ? `the base's own items left on: ${leftovers.map(([n]) => n).join(", ")}` : "none of the base's own items left on",
      `its own check: ${checkOk ? "passed" : checks.map((c) => (c.ok ? "ok" : c.why)).join("; ") || "none run"}`,
    ].join(". "));
    if (k === "c") {
      const sw = methods.wounds?.autoCalc;                // the switch the plan set (methods.json, or the probe's where it saw one)
      res("wounds switch", sw && sheet.autoCalc?.[sw] === false && sheet.numbers.w === e.numbers.w ? "PASS" : "FAIL",
        `${sw ?? "(no switch found)"} is ${JSON.stringify(sheet.autoCalc?.[sw])} on sheet C; W ${sheet.numbers.w}, the block's ${e.numbers.w}`);
    }
  }
  // A question left open by a step that hung is World CLI's own finding (docs/agents/world-change.md: it does no harm
  // and goes at the hidden login's next reload). One open with no step hung is a question nothing caught: a fail.
  const hung = rows.some((r) => (r.steps ?? []).some((s) => s.state === "hung"));
  const strayQuestion = newWindows.length > 0 && !hung;
  res("no question left open", !newWindows.length ? "PASS" : hung ? "FINDING" : "FAIL", !newWindows.length ? "no new dialog on the hidden login"
    : `windows open on the hidden login since the index step: ${newWindows.map((w) => `${w.kind} "${w.title}"`).join(", ")}${hung ? " (left by the step that hung; it goes at the hidden login's next reload)" : ""}`);

  // the way that worked for each kind
  const good = (key, way) => kinds[key]?.[way] === true;
  const found = Object.keys(kinds).filter((x) => !x.startsWith("base ") && x !== "plain" && x !== "asks");
  const m = JSON.parse(JSON.stringify(methods));
  const allData = found.length > 0 && found.every((x) => !good(x, "import") && good(x, "data"));
  m.items = {
    onBase: Object.keys(kinds).filter((x) => x.startsWith("base ")).every((x) => good(x, "update")) ? "update" : "hand",
    found: allData ? "data" : "import",
    asks: rows.find((r) => r.sheet === "d")?.ok && !newWindows.length ? "data" : "hand",
    plain: good("plain", "data") ? "data" : "hand",
  };
  m.byKind = allData ? {} : Object.fromEntries(found.filter((x) => !good(x, "import")).map((x) => [x, good(x, "data") ? "data" : "hand"]));
  const row = (k) => rows.find((r) => r.sheet === k);
  const passed = !!(row("a") && row("b") && row("c")) && (row("a").ok || row("b").ok) && row("c").ok && !strayQuestion
    && results.find((r) => r.what === "wounds switch")?.verdict === "PASS";
  m.trial = passed ? { date: day.slice(0, 10), note: `stat block trial passed: ${Object.entries(kinds).map(([x, w]) => `${x} by ${Object.entries(w).filter(([, v]) => v).map(([y]) => y).join("/") || "no way"}`).join(", ")}` } : null;
  res("methods", passed ? "PASS" : "FAIL", `found ${m.items.found}, on the base ${m.items.onBase}, may ask ${m.items.asks}, plain ${m.items.plain}${Object.keys(m.byKind).length ? `, by kind ${JSON.stringify(m.byKind)}` : ""}`);
  return { passed, results, rows, kinds, newWindows, methods: m };
}

// The tidy file, run after the check: every trial sheet goes to the Build bin.
export function tidyChange(sheets, pinned) {
  return { build: "adventure-loader", thread: THREAD, why: "Stat block trial, tidy: the trial sheets go to the Build bin", worldCli: pinned, pcs: [],
    steps: sheets.map((name, i) => ({ id: `bin-${i + 1}`, bin: { actor: name, in: SUB }, tokens: "leave", note: name })),
    check: sheets.map((name) => ({ read: "actor.list", params: { name: `(bin) ${name}` }, expect: { count: 1 }, note: `${name} is in the bin` })) };
}

// The plan the cloud wrote, made again from the same index, details and probe (the PC step's check uses it): the
// files in world-changes/ that differ from it, by name. Empty when the committed files are this plan.
export function differs(plan, readCommitted) {
  return plan.files.filter(({ name, change }) => JSON.stringify(readCommitted(name)) !== JSON.stringify(change)).map((f) => f.name);
}

// ---------- the cloud step: the trial's change files into world-changes/

async function main(argv) {
  const { opt } = cli(argv.slice(2), ["probe", "day", "round", "index", "details"]);
  if (argv[2] !== "files" || !opt.probe) {
    console.log("usage: node tools/adventure/trial.mjs files --probe <probe.json> [--day YYYY-MM-DD] [--round N] [--write]");
    process.exit(2);
  }
  const { lint } = await import("../world-cli/runner.mjs");
  const { loadRegistry, makeRules } = await import("../world-cli/rules.mjs");
  const registry = loadRegistry(), rules = makeRules(registry);
  const index = loadIndex(opt.index ?? INDEX_FILE, { details: opt.details ?? DETAILS_FILE, needDetails: true });
  const probe = readJson(opt.probe);
  if (probe.made !== index.made) throw new Error(`the probe (${probe.made}) is not from the index run of ${index.made}: stage all three from one index step`);
  const methods = withProbe(readJson(path.join(ROOT, "tools", "adventure", "methods.json")), probe);
  if (opt.round !== undefined && !/^[2-9]$/.test(String(opt.round))) throw new Error("--round is 2 to 9 (round 1 has no label)");
  const day = `${opt.day ?? new Date().toISOString().slice(0, 10)}${opt.round ? `-r${opt.round}` : ""}`;
  const plan = trialChanges({ index, methods, day, aliases: tryJson(ALIASES_FILE)?.items ?? {} });
  for (const n of plan.notes) console.log(`NOTE       ${n}`);
  let bad = 0;
  for (const { name, change } of plan.files) {
    const l = lint(change, { registry, rules, fileName: name });
    for (const e of l.errors) { bad++; console.log(`FAIL       ${name}: ${e}`); }
    const f = path.join(ROOT, "world-changes", name);
    if (opt.write && !l.errors.length) writeFileSync(f, JSON.stringify(change, null, 2) + "\n");
    console.log(`${opt.write && !l.errors.length ? "wrote" : "would write"}${opt.write ? "     " : ""} world-changes/${name}: ${change.steps.length} steps, ${change.check.length} check${existsSync(f) && !opt.write ? " (there already)" : ""}`);
  }
  console.log(`picked     ${Object.entries(plan.picked).map(([k, v]) => `${k} "${v ?? "-"}"`).join(", ")}`);
  if (bad) process.exit(1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main(process.argv).catch((e) => { console.log(`STOPPED    ${e.message}`); process.exit(1); });
