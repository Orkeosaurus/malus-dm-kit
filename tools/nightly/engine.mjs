// The nightly run of the Foundry tests: everything that needs no PC (brief project-files/briefs/nightly-tests.md).
// What is due, what it gives way to, which scripts come first, what a result means beside the last one, and the report.
// The PC's side (what Windows, Foundry and the bridge say; starting a script) is tools/nightly/pc.mjs; the run itself is
// tools/nightly-tests.mjs. Tests: tools/test/nightly.test.mjs.

export const DEFAULTS = {
  on: false, start_hour: 4, end_hour: 9, night_minutes: 120, script_minutes: 25,
  idle_minutes: 45, pc_step_minutes: 45, hold_hours: 4,
};

const pad = (n) => String(n).padStart(2, "0");
// The PC's own date and hour: the night belongs to the day it begins on.
export const dayOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const inWindow = (cfg, d) => {
  const h = d.getHours(), a = cfg.start_hour, b = cfg.end_hour;
  return a <= b ? h >= a && h < b : h >= a || h < b;
};
// The last start the "Malus repo sync" task gives this window (it starts the run every 15 minutes).
export const lastCall = (cfg, d) => inWindow(cfg, d) && !inWindow(cfg, new Date(d.getTime() + 15 * 60000));

// Is a run due? {run: true} or {run: false, why}. `now`: started by hand, whatever the switch, the hour and the day say.
export function due(cfg, state, d, { now = false } = {}) {
  if (now) return { run: true };
  if (!cfg.on) return { run: false, why: "the nightly run is switched off (tools/nightly/nightly.json, \"on\")" };
  if (!inWindow(cfg, d)) return { run: false, why: `it begins between ${cfg.start_hour}:00 and ${cfg.end_hour}:00 by the PC's clock` };
  if (state.night === dayOf(d)) return { run: false, why: "tonight's run is done" };
  return { run: true };
}

// The hours went by with no run and no report (the PC asleep or off, or the task not started): say so once, after them.
export const missed = (cfg, state, d) => !!cfg.on && !inWindow(cfg, d) && cfg.start_hour <= cfg.end_hour && d.getHours() >= cfg.end_hour && state.night !== dayOf(d);

// What a word on the command line must be: [] when the words are sound.
export function argFaults(argv) {
  const out = [], val = (k) => argv[argv.indexOf(k) + 1];
  for (const k of ["--only", "--ignore", "--minutes"]) if (argv.includes(k) && (!val(k) || val(k).startsWith("--"))) out.push(`${k} needs a value`);
  if (argv.includes("--minutes") && !(Number(val("--minutes")) > 0 && Number.isFinite(Number(val("--minutes"))))) out.push("--minutes is a number above 0");
  for (const r of argv.includes("--ignore") ? String(val("--ignore") ?? "").split(",") : []) if (r && !r.startsWith("--") && !REASONS.includes(r.trim())) out.push(`--ignore takes: ${REASONS.join(", ")}`);
  if (argv.includes("--ignore") && !argv.includes("--now") && !argv.includes("--dry")) out.push("--ignore goes with --now or --dry only: the night's own run passes over nothing");
  return [...new Set(out)];
}

// ---------- what it gives way to ----------
// `facts` is what tools/nightly/pc.mjs read off the PC; a fact it could not read is null, and null gives way too.
// `ignore`: names left out by hand (the PC test of the runner is itself a PC step with Dustin near).
export const REASONS = ["running", "hold", "sync", "foundry", "players", "logins", "fight", "dm", "practice", "tests", "pc-step", "idle", "screen"];
export function giveWay(facts, cfg, ignore = []) {
  const skip = new Set(ignore), min = (n) => `${Math.round(n)} minute${Math.round(n) === 1 ? "" : "s"}`;
  const rules = [
    ["running", () => facts.running && `another nightly run is at work (process ${facts.running})`],
    ["hold", () => facts.hold && `the PC test line holds it off${facts.hold.why ? ` (${facts.hold.why})` : ""}`],
    ["sync", () => facts.pause && "a build holds the repo sync (its PAUSE file is there)"],
    ["foundry", () => facts.table ? null : facts.foundry === false ? "Foundry is closed" : "the hidden Claude login does not answer in the Malus world"],
    ["players", () => facts.table?.players?.length && `a game is on (${facts.table.players.join(", ")})`],
    ["logins", () => facts.table?.others?.length && `someone is logged in to Foundry (${facts.table.others.join(", ")})`],
    ["fight", () => facts.table?.fights && `a fight stands on the tracker (${facts.table.fights}): the tests would clear it`],
    ["dm", () => facts.dm == null ? "the DM bridge does not answer" : facts.dm && `the DM is at work (${facts.dm})`],
    ["practice", () => facts.practice && "a practice night is on"],
    ["tests", () => facts.tests == null ? "the running programs could not be listed" : facts.tests?.length && `a test is running (${facts.tests[0]})`],
    ["pc-step", () => facts.pcStep == null ? "no way to tell whether a PC step is at work"
      : facts.pcStep < cfg.pc_step_minutes && `a PC step was at work ${min(facts.pcStep)} ago`],
    ["idle", () => facts.idle == null ? "no way to tell whether Dustin is at the PC"
      : facts.idle < cfg.idle_minutes && `the PC was used ${min(facts.idle)} ago`],
    ["screen", () => facts.screen == null ? "no way to tell whether a game or a film is on the screen"
      : facts.screen && "a program keeps the screen awake (a game, a film)"],
  ];
  for (const [name, why] of rules) {
    if (skip.has(name)) continue;
    const w = why();
    if (w) return { name, why: w };
  }
  return null;
}

// ---------- the list ----------
export const idOf = (t) => [t.script, ...(t.args ?? [])].join(" ");
// Faults in the list: [] when it is sound. `exists(path)`: is that script in dm-kit/build-test?
export function lintList(tests, exists) {
  const out = [], seen = new Set();
  if (!Array.isArray(tests) || !tests.length) return ["the list is empty"];
  for (const t of tests) {
    const id = idOf(t ?? {});
    if (typeof t?.script !== "string" || !/^[\w-]+(\/[\w.-]+)+\.mjs$/.test(t.script) || t.script.includes("..")) { out.push(`not a script under dm-kit/build-test: ${JSON.stringify(t)}`); continue; }
    if (t.args !== undefined && !(Array.isArray(t.args) && t.args.every((a) => typeof a === "string"))) out.push(`${t.script}: args is a list of words`);
    if ((t.args ?? []).some((a) => /^--(dm|night|cleanup|his|reload-table|switch)$/.test(a))) out.push(`${id}: that argument is not for a run nobody watches`);
    if (seen.has(id)) out.push(`${id}: listed twice`);
    seen.add(id);
    if (!exists(t.script)) out.push(`${t.script}: no such script`);
  }
  return out;
}

// Tonight's order: what never ran first (in the list's order), then what ran longest ago. `only`: names that must be in it.
export function order(tests, results, only = null) {
  const pick = only ? tests.filter((t) => only.some((o) => idOf(t).includes(o))) : tests;
  return pick.map((t, i) => ({ t, i, at: results[idOf(t)]?.at ?? 0 })).sort((a, b) => a.at - b.at || a.i - b.i).map((x) => x.t);
}

// ---------- one result beside the last ----------
// A run: {ok, why, at, minutes, lines}. The kept record: {last: "green" | "red", at, green_at, red_since, why, lines, minutes}.
// change: "went red" (was green), "still red", "never green", "green again", "green".
export function judge(before, run) {
  const rec = { last: run.ok ? "green" : "red", at: run.at, minutes: run.minutes ?? null,
    green_at: run.ok ? run.at : before?.green_at ?? null,
    red_since: run.ok ? null : before?.last === "red" ? before.red_since ?? before.at : run.at };
  if (!run.ok) { rec.why = run.why ?? "a check failed"; rec.lines = (run.lines ?? []).slice(0, 8); }
  const change = run.ok ? (before?.last === "red" ? "green again" : "green")
    : before?.last === "green" ? "went red" : before?.green_at ? "still red" : "never green";
  return { rec, change };
}

// The lines worth keeping from a failed script's output: its FAIL lines and what they got, cut short.
export function failLines(text, max = 8, width = 300) {
  const lines = String(text ?? "").split(/\r?\n/), out = [];
  for (let i = 0; i < lines.length && out.length < max; i++) {
    if (!/^FAIL\b/.test(lines[i])) continue;
    out.push(lines[i].slice(0, width));
    if (/^\s+got:/.test(lines[i + 1] ?? "") && out.length < max) out.push(lines[i + 1].trim().slice(0, width));
  }
  if (!out.length) out.push(...lines.filter((l) => l.trim()).slice(-3).map((l) => l.slice(0, width)));
  return out;
}

// What the world shows before and after a script: the differences, [] when it is as it was. `left: true` marks what a
// script left behind (a sandbox reset that takes old things away is only told).
export function worldChanges(before, after) {
  const out = [];
  if (!before || !after) return [{ text: "the world could not be read after it", left: true }];
  if (before.active !== after.active) out.push({ text: `the active scene was ${after.activeName ?? "none"} after it, not ${before.activeName ?? "none"}`, left: true, scene: true });
  for (const k of Object.keys(before.counts ?? {})) {
    const d = (after.counts?.[k] ?? 0) - before.counts[k];
    if (d) out.push({ text: `${k}: ${d > 0 ? "+" : ""}${d} outside the build bin`, left: d > 0 });
  }
  if (after.fights > (before.fights ?? 0)) out.push({ text: `${after.fights} fight${after.fights === 1 ? "" : "s"} left on the tracker`, left: true });
  if ((after.others ?? []).length) out.push({ text: `still logged in: ${after.others.join(", ")}`, left: true });
  return out;
}

// ---------- the report ----------
const when = (ms) => { const d = new Date(ms); return `${dayOf(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
// night: {began, ended, ran: [{id, change, minutes, notes}], stopped: why | null, skipped: why | null, left: n}
export function report(night, results, tests) {
  const L = [], ids = tests.map(idOf), of = (c) => night.ran.filter((r) => r.change === c);
  const name = (id) => `\`${id}\``;
  L.push("# The nightly run of the Foundry tests", "");
  L.push("Written on the PC by `tools/nightly-tests.mjs`; the repo sync commits it. Brief: `project-files/briefs/nightly-tests.md`.", "");
  if (night.skipped) {
    L.push(`**${dayOf(new Date(night.began))}: it did not run.** ${cap(night.skipped)}.`, "");
  } else {
    const red = of("went red");
    L.push(`**${when(night.began)} to ${when(night.ended).slice(11)}: ${night.ran.length} script${night.ran.length === 1 ? "" : "s"} run, ` +
      `${red.length ? `${red.length} WENT FROM GREEN TO RED` : "none went from green to red"}.**` +
      (night.stopped ? ` It stopped early: ${night.stopped}.` : "") + (night.left ? ` ${night.left} wait for the next night.` : ""), "");
    if (night.sounds) L.push(`**THE SOUND SWITCHES COULD NOT BE PUT BACK.** They were: ${JSON.stringify(night.sounds)}. Both are off now.`, "");
    const block = (title, rows, withWhy) => {
      if (!rows.length) return;
      L.push(`## ${title}`, "");
      for (const r of rows) {
        const rec = results[r.id] ?? {};
        L.push(`- ${name(r.id)}${withWhy ? `: ${rec.why ?? "a check failed"}${rec.green_at ? ` (last green ${when(rec.green_at)})` : ""}` : ""}`);
        if (withWhy) for (const l of rec.lines ?? []) L.push(`  - \`${l.replace(/`/g, "'")}\``);
        for (const n of r.notes ?? []) L.push(`  - note: ${n}`);
      }
      L.push("");
    };
    block("Went from green to red", red, true);
    block("Green again", of("green again"), false);
    block("Still red", of("still red"), true);
    block("Red, and never seen green by this run", of("never green"), true);
    const noted = of("green").filter((r) => r.notes?.length);
    block("Green, with a note", noted, false);
  }
  const all = ids.map((id) => [id, results[id]]), n = (f) => all.filter(([, r]) => f(r)).length;
  L.push("## Where every script stands", "",
    `${ids.length} on the list: ${n((r) => r?.last === "green")} green, ${n((r) => r?.last === "red")} red, ${n((r) => !r)} not run yet.`, "");
  const reds = all.filter(([, r]) => r?.last === "red");
  if (reds.length) {
    L.push("| Red | Since | Last green |", "| --- | --- | --- |");
    for (const [id, r] of reds) L.push(`| ${name(id)} | ${when(r.red_since ?? r.at)} | ${r.green_at ? when(r.green_at) : "never"} |`);
    L.push("");
  }
  return L.join("\n");
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
