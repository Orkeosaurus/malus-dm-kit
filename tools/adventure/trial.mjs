// The stat block trial's plan and verdict, as pure code (adventure loader Build 1; brief
// project-files/briefs/adventure-loader.md, section 3, "First thing the build proves"). The PC step's script,
// dm-kit/build-test/adventure-loader/trial.mjs, reads the world and runs the files; this module decides what goes in
// the files and what the read-back means, so node --test can try both without Foundry (tools/test/adventure-trial.test.mjs).
//
// The trial: four made-up sheets on the Core "Human", flagged as the sandbox's, in the Actor folder
// "Adventure loader trial" > "Ladder". A: every printed item imported from the compendium. B: every item made from
// the compendium entry's own data. C: Wounds the Core sum does not give, with the sheet's own sum switched off.
// D: an item that may ask a question when made (a creation script), made from data: a hang there is the finding the
// brief allows ("needs a hand on the sheet"), not a failure. The items come from the index (names read, never
// guessed): a trait with a rating, a grouped skill, a talent with an effect, a weapon, a plain trapping, and the
// base's own trait and skill given new values. GENERIC: it knows no adventure.
import { CHARS, KEYS, LOADER_VERSION, lookup, pick } from "./pack.mjs";
import { matchCast } from "./match.mjs";
import { buildChange, woundsByFormula } from "./build-change.mjs";

export const TITLE = "Adventure loader trial", FOLDER = TITLE, SUB = "Ladder";
export const THREAD = "Build the adventure loader";
export const SHEETS = { a: "Trial sheet A (import)", b: "Trial sheet B (data)", c: "Trial sheet C (wounds)", d: "Trial sheet D (asks)" };
const WHAT = { a: "import", b: "data", c: "wounds", d: "asks" };
export const PLAIN = "Trial tally stick";                  // a trapping no compendium has: made plain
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
  if (probe?.woundsSwitch) m.wounds = { autoCalc: probe.woundsSwitch };
  return m;
}

const it = (printed, name, spec, value) => ({ printed, name, ...(spec ? { spec } : {}), ...(value !== undefined ? { value: String(value) } : {}) });
const split = (n) => { const m = /^(.+?) \((.+)\)$/.exec(n); return m ? [m[1], m[2]] : [n, null]; };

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
  return {
    human, humanPack: humanHit.pack, notes,
    baseTrait: human.items.find(([, t, spec]) => t === "trait" && /^\+?\d+$/.test(spec)) ?? null,
    baseSkill: human.items.find(([n, t, , adv]) => t === "skill" && adv > 0 && core.some((e) => e.n === n && e.c)) ?? null,
    grouped: pickOr("grouped skill", first((e) => e.t === "skill" && free(e) && !e.ask && /\(.+\)/.test(e.n) && e.c, ["Lore (Reikland)"])),
    talent: pickOr("talent with an effect and no question", first((e) => e.t === "talent" && free(e) && e.e && !e.ask, ["Very Strong", "Hardy"])),
    weapon: pickOr("plain weapon", first((e) => e.t === "weapon" && free(e) && !e.e && !e.ask, ["Dagger"])),
    trait: pickOr("trait with a rating", first((e) => e.t === "trait" && free(e) && !e.ask && !!ratingOf(index, e.n), ["Armour"])),
    asks: pickOr("talent that asks a question", first((e) => e.t === "talent" && free(e) && e.e && e.ask, ["Acute Sense"])),
  };
}

// One sheet's made-up block, as find.py would give it: the Human's numbers a little changed, and its lists.
export function blockFor(k, pk, index) {
  const h = pk.human;
  const shift = { ws: 5, bs: 3, s: 7, t: 4, i: 2, ag: 1, wp: 6, fel: -2 };
  const numbers = { m: h.m, ...Object.fromEntries(CHARS.map((c) => [c, (h.ch[c] ?? 30) + (shift[c] ?? 0)])), w: null };
  // the order the steps run in: the talent with an effect last, so a hang there keeps no other item from being tried
  const lists = { trappings: [], skills: [], traits: [], talents: [] };
  const skills = Object.values(index.packs).flatMap((p) => (p.type === "Item" ? p.entries : [])).filter((e) => e.t === "skill");
  const chOf = (n) => skills.find((e) => e.n === n)?.c ?? skills.find((e) => e.n === split(n)[0])?.c;
  const skill = (n, extra) => { const [b, s] = split(n); const v = numbers[chOf(n)] + extra; return it(`${n} ${v}`, b, s, v); };
  const plus = (spec) => (/^\+/.test(spec) ? "+" : "");
  if (pk.baseTrait) {
    const [n, , spec] = pk.baseTrait;
    const v = `${plus(spec)}${Number(spec.replace("+", "")) + 1}`;
    lists.traits.push(it(`${n} ${v}`, n, null, v));
  }
  if (k === "a" || k === "b") {
    if (pk.baseSkill) lists.skills.push(skill(pk.baseSkill[0], pk.baseSkill[3] + 5));
    if (pk.grouped) lists.skills.push(skill(pk.grouped.n, 10));
    if (pk.trait) { const v = `${plus(ratingOf(index, pk.trait.n) ?? "")}2`; lists.traits.push(it(`${pk.trait.n} ${v}`, pk.trait.n, null, v)); }
    if (pk.talent) lists.talents.push(it(pk.talent.n, ...split(pk.talent.n)));
    if (pk.weapon) lists.trappings.push(it(pk.weapon.n, pk.weapon.n));
    lists.trappings.push(it(`2 ${PLAIN}s`, `${PLAIN}s`));
  }
  if (k === "d" && pk.asks) lists.talents.push(it(pk.asks.n, ...split(pk.asks.n)));
  const line = { a: 10, b: 30, c: 50, d: 70 }[k];
  return { line, page: 1, name: SHEETS[k], numbers, lists, end_line: line + 10, problems: [] };
}

// The trial's change files: [{ name, change }], and what each sheet should look like after.
export function trialChanges({ index, methods, day, aliases = {} }) {
  const pk = pickItems(index);
  const pack = { slug: "adventure-loader-trial", title: TITLE, loader: LOADER_VERSION };
  const ways = { a: { ...methods.items, found: "import" }, b: { ...methods.items, found: "data" }, c: { ...methods.items }, d: { ...methods.items, asks: "data" } };
  const files = [], expected = {};
  for (const k of ["a", "b", "c", "d"]) {
    if (k === "d" && !pk.asks) continue;
    const blk = blockFor(k, pk, index);
    const rec = { name: SHEETS[k].replace(/ \(.*\)$/, ""), actorName: SHEETS[k], card: null, count: 1, block: { lines: [blk.line, blk.end_line], page: 1 },
      actor: { how: "book block", base: { pack: pk.humanPack, name: "Human" } }, folder: `${FOLDER}/${SUB}` };
    const { cast, report } = matchCast([rec], { blocks: [blk] }, index, { aliases });
    if (report.problems.length) throw new Error(`match: ${report.problems.join("; ")}`);
    const r = cast[0];
    const m = { ...methods, trial: { date: day, note: "trial run" }, items: ways[k], byKind: {} };
    const made = (r.actor.items ?? []).filter((x) => !x.skip && (x.from || x.make) && !(x.asks && m.items.asks === "hand"));
    const sum = woundsByFormula(blk.numbers, made);
    r.actor.numbers = { ...r.actor.numbers, w: k === "c" ? sum + 3 : sum };
    const { change, gaps, problems } = buildChange({ pack, cast: [r], index, methods: m, date: day, thread: THREAD, trial: true,
      flags: { sandbox: true, adventureLoaderTrial: true }, folders: [FOLDER, SUB] });
    if (problems.length) throw new Error(`build-change: ${problems.join("; ")}`);
    change.why = WHY[k];
    change.notes = `Written by dm-kit/build-test/adventure-loader/trial.mjs files from tools/adventure/trial.mjs${gaps.length ? `; not made: ${gaps.map((g) => `${g.item} (${g.kind})`).join(", ")}` : ""}.`;
    const name = fileName(day, `${k}-${WHAT[k]}`);
    files.push({ name, change });
    expected[k] = { sheet: SHEETS[k], file: name, numbers: r.actor.numbers, items: r.actor.items, base: pk.human.items, methods: m.items, gaps };
  }
  const picked = { baseTrait: pk.baseTrait?.[0] ?? null, baseSkill: pk.baseSkill?.[0] ?? null,
    ...Object.fromEntries(["grouped", "talent", "weapon", "trait", "asks"].map((x) => [x, pk[x]?.n ?? null])), plain: PLAIN };
  return { files, expected, picked, notes: pk.notes };
}

// ---------- the verdict

const HUNG = (e) => /TIMEOUT|EXEC_ENDED|DISCONNECTED|DAEMON_UNAVAILABLE/.test(String(e?.code ?? "")) || /timed? ?out/i.test(String(e?.message ?? ""));
const ALARM = (e) => e?.code === "INTERNAL_ERROR" && (e.details?.paths || e.details?.fields);
export const stateOf = (s) => (!s ? "not run" : ["done", "skipped", "read"].includes(s.status) ? "clean" : ALARM(s.error) ? "false alarm?" : HUNG(s.error) ? "hung" : s.status ?? "not run");

const wayOf = (rec, ways) => (rec.skip ? null : rec.onBase ? ways.onBase : rec.from && rec.asks ? ways.asks : rec.from ? ways.found : rec.make ? ways.plain : null);
const sheetName = (rec) => ((rec.kind === "skill" || rec.kind === "talent") && rec.spec ? `${rec.name} (${rec.spec})` : rec.name);

// What one printed item should look like on the sheet, and whether it does.
export function itemVerdict(rec, sheet) {
  const name = sheetName(rec);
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
      const way = wayOf(rec, e.methods);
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
    const printed = new Set(e.items.filter((x) => !x.skip).map((x) => x.name));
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
      const sw = probe?.woundsSwitch;
      res("wounds switch", sw && sheet.autoCalc?.[sw] === false && sheet.numbers.w === e.numbers.w ? "PASS" : "FAIL",
        `${sw ?? "(no switch found)"} is ${JSON.stringify(sheet.autoCalc?.[sw])} on sheet C; W ${sheet.numbers.w}, the block's ${e.numbers.w}`);
    }
  }
  res("no question left open", newWindows.length ? "FAIL" : "PASS", newWindows.length ? `windows open on the hidden login since the index step: ${newWindows.map((w) => `${w.kind} "${w.title}"`).join(", ")}` : "no new dialog on the hidden login");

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
  const passed = !!(row("a") && row("b") && row("c")) && (row("a").ok || row("b").ok) && row("c").ok && !newWindows.length
    && results.find((r) => r.what === "wounds switch")?.verdict === "PASS";
  m.trial = passed ? { date: day, note: `stat block trial passed: ${Object.entries(kinds).map(([x, w]) => `${x} by ${Object.entries(w).filter(([, v]) => v).map(([y]) => y).join("/") || "no way"}`).join(", ")}` } : null;
  res("methods", passed ? "PASS" : "FAIL", `found ${m.items.found}, on the base ${m.items.onBase}, may ask ${m.items.asks}, plain ${m.items.plain}${Object.keys(m.byKind).length ? `, by kind ${JSON.stringify(m.byKind)}` : ""}`);
  return { passed, results, rows, kinds, newWindows, methods: m };
}

// The tidy file: every trial sheet still out of the bin goes in.
export function tidyChange(readback, pinned) {
  const out = readback.sheets.filter((s) => !s.binned);
  if (!out.length) return null;
  return { build: "adventure-loader", thread: THREAD, why: "Stat block trial, tidy: the trial sheets go to the Build bin", worldCli: pinned, pcs: [],
    steps: out.map((s, i) => ({ id: `bin-${i + 1}`, bin: { actor: s.name, in: s.folder }, tokens: "leave", note: s.name })),
    check: out.map((s) => ({ read: "actor.list", params: { name: `(bin) ${s.name}` }, expect: { count: 1 }, note: `${s.name} is in the bin` })) };
}
