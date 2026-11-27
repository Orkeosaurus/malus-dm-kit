// The roll desk, Build 2 (2026-11-26, brief project-files/briefs/haiku-rolls-nudges-alerts.md "PC step, Build 2", issue
// #54): quiet nudges and tripped watches, the real test for the PC step. Run from the clone's top folder, with no player
// in the game, after the deploy, a bridge restart (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and an F5 in
// every open Foundry window (the GM window's: node dm-kit/build-test/reload-gm/reload-gm.mjs; watch.js changed).
//   node dm-kit/build-test/roll-desk/test-nudges.mjs              checks 1 to 9 (about 6 sandbox DM turns, 6 desk calls
//                                                                 and one judge call: about 20 minutes)
//   node dm-kit/build-test/roll-desk/test-nudges.mjs --no-new     without starting a fresh sandbox conversation
// Two stand-in players (the logins that play Gundrik and Miri, else the first two with a PC). The quiet timer is fired by
// the bridge's test switch (POST /rolldesk {mode, nudge: true}), not by five minutes of silence; a watch is tripped by an
// event posted to POST /observe as watch.js posts one (a PC's token moved, with the watch's alert tag), not by a token.
// Checks: 1 the DM's scene reply carries an [if quiet] list, cut from every history entry and chat message and kept by
// the bridge (GET /rolldesk quiet_list); 2 a nudge: the desk asks the PC with least to do (roll-desk.log "to" is among
// the prompt's "Least to do"), or uses a push; no DM turn; 3 over up to three more nudges, a push the desk used is never
// offered or used again (INFO when the desk chose no push; QUIET makes no turn and no history entry, INFO when never
// chosen); 4 the DM's next prompt names what the desk asked or used (its "Told" block); 5 a watch is told from its note,
// never naming the watch or hinting one was set; 6 a watch marked mine and a PC at 0 Wounds go to the DM, with no desk
// call; 7 a note that means an ambush is handed back and the DM answers the alert; 8 DM Helper `watch add` keeps
// `mine: true` and `watch list` says so; 9 the costs: a nudge and a watch told by the desk against the DM's quiet-table
// turn (the sandbox held on sonnet for one nudge). One Sonnet call with no tools judges every telling for Rule Zero and
// for keeping what the note calls hidden.
// What it changes: the sandbox conversation (a fresh one unless --no-new), what its real DM turns do in the sandbox, one
// DM Helper watch added and removed. Never the campaign, never roll-config.json. Prints PASS / FAIL / INFO; exits 1 on a
// failed check.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { PANEL, MODE, sleep, pass, fail, info, check, done, get, post, state, preflight, cast, usageLines, play } from "../fresh-conversation/lib.mjs";
import { claudeExe } from "../gm-screen/dm-turn.mjs";

const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const ROLL_LOG = path.join(PANEL, "logs", "roll-desk.log");
const BT = "[Build test, from Claude's PC step, out of character]";
const JUDGE_MODEL = "claude-sonnet-5-5";
const T0 = Date.now() / 1000;
const HINT = /\b(?:tripped|tripwire|trigger(?:ed|s)?|alert(?:ed|s)?|DM\s+Helper|watch(?:es|ed)?)\b/i;

const now = () => Date.now() / 1000;
async function until(fn, test, ms, step = 500) {
  const t = Date.now();
  let v;
  while (Date.now() - t < ms) {
    try { v = await fn(); } catch { v = undefined; }
    if (test(v)) return { ok: true, v };
    await sleep(step);
  }
  return { ok: false, v };
}
const desk = () => get("/rolldesk");
const view = async () => (await desk()).modes?.[MODE] ?? {};
const hold = (body) => post("/rolldesk", { mode: MODE, ...body });
const jsonLines = (p) => {
  let text = "";
  try { text = fs.readFileSync(p, "utf8"); } catch { return []; }
  return text.split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
};
const deskLog = (t, job) => jsonLines(ROLL_LOG).filter((r) => r.t >= t - 0.5 && r.mode === MODE && (!job || r.job === job));
const usage = (t, kinds) => usageLines(t).filter((l) => l.mode === MODE && (!kinds || kinds.includes(l.kind)));
const count = async () => (await state(MODE, 999999)).count;
const since = async (c) => (await state(MODE, c)).history;
const idle = async () => { const s = await state(MODE, 999999); return !s.busy && !s.waiting; };
const deskEntries = (entries, job) => entries.filter((e) => e.role === "dm" && e.desk === job);
const dmTurns = (t) => usage(t).filter((l) => typeof l.lines === "number");        // the DM's own turns
const settle = async (ms = 90000) => { await sleep(1500); await until(idle, Boolean, ms, 1000); await sleep(2000); };
const told = [];       // every telling, for the judge: {check, before, note, text}

// ---------- 0. the setup ----------
const pre = await preflight();
const f = pre.f;
let d0;
try { d0 = await desk(); } catch (e) { d0 = { error: String(e?.message ?? e) }; }
if (!d0 || d0.error || !d0.config) { fail("0. the bridge runs this build (GET /rolldesk answers): restart it", d0); done(); }
check(d0.config.nudges?.tutorial === "haiku" && d0.config.watches?.tutorial === "haiku" && d0.config.nudges?.campaign === "sonnet"
  && d0.config.watches?.campaign === "sonnet", "0. roll-config.json: the sandbox's nudges and watches on haiku, the campaign's on sonnet",
  { nudges: d0.config.nudges, watches: d0.config.watches });
check(d0.ok && !(d0.check?.missing ?? []).length && !d0.check?.error && d0.check?.tokens < 10000,
  `0. the desk's instructions were cut whole, the two new heads with them (${d0.check?.tokens} tokens)`, d0.check);
check((d0.modes?.[MODE] ?? {}).quiet_list !== undefined, "0. GET /rolldesk shows the quiet list (this build)", d0.modes?.[MODE]);
const { a: A0, b: B0 } = cast(pre.table);
if (!A0 || !B0) { fail("0. two logins with a PC to stand in for the players (User Configuration)", pre.table.party); done(); }
const A = { ...A0 }, B = { ...B0 };
info(`0. stand-ins: A = ${A.user} (${A.pc}), B = ${B.user} (${B.pc})`);
await hold({ seconds: 0 });
if (!has("--no-new")) {
  await post("/new", { mode: MODE });
  await sleep(1500);
  info("0. a fresh sandbox conversation (the desk's on-line names its three jobs on the first prompt)");
}

// ---------- 1. the [if quiet] list ----------
const PUSHES = ["A cart rattles into the inn yard and the carter bellows for the ostler. Not who sent the cart.",
  "Rain finds the leak above the bar; the barman sets a bucket under it and curses the roof.",
  "A dog in the yard starts barking at something by the stable, then stops."];
let c1 = await count(), t1 = now();
let r1 = await play(`${BT} a test order for the roll desk build. In three or four sentences set the scene: the inn's ` +
  `common room in the evening, ${A.pc} by the fire, ${B.pc} at the bar, the barman polishing cups. End on a question to ` +
  `${A.pc}. Then, last, write this block exactly as written, and nothing after it:\n\n[if quiet]\n` +
  PUSHES.map((p) => `- ${p}`).join("\n") + "\n[/if quiet]", { who: A.pc, user: A.user });
await settle();
let ql = (await view()).quiet_list;
if (!ql) {
  info("1. the reply kept no list: asking once more");
  r1 = await play(`${BT} Your last reply did not end with the [if quiet] block. Write one short sentence of story and the ` +
    `block exactly as the order wrote it.`, { who: A.pc, user: A.user });
  await settle();
  ql = (await view()).quiet_list;
}
check(ql && ql.pushes >= 2 && !ql.used.length, `1. the bridge kept the DM's [if quiet] list (${ql?.pushes ?? 0} pushes)`, ql);
const leak = (s) => /\[\s*\/?\s*if\s+quiet|ostler|bucket under it/i.test(String(s ?? ""));
const seen = (await since(c1)).filter((e) => e.role !== "player" && leak(e.text));
const chat = await f.ev(`game.messages.contents.filter((m) => m.timestamp > ${Math.floor(t1 * 1000)}).map((m) => m.content)`).catch(() => []);
check(!seen.length && !(chat ?? []).some(leak), "1. the list is in no history entry and no chat message", { seen, chat });
// A speaks twice more, so B has had least to do
for (const line of ["I stretch my hands to the fire.", "I listen to the rain on the shutters."]) {
  await play(line, { who: A.pc, user: A.user });
  await settle();
}

// ---------- 2 to 4. the nudges ----------
async function nudge() {
  await until(idle, Boolean, 60000, 1000);
  const at = now(), c = await count(), turns = dmTurns(at).length;
  const r = await hold({ nudge: true });
  await until(async () => deskLog(at, "nudge").length, Boolean, 30000, 500);
  await settle();
  const rec = deskLog(at, "nudge").at(-1) ?? null;
  const entries = await since(c);
  return { at, r, rec, entries, told: deskEntries(entries, "nudge"), dm: dmTurns(at).length - turns };
}
// what the desk saw before it spoke: the exchanges in its own prompt, for the judge
const exch = (rec) => /The last exchanges at the table, word for word:\n([\s\S]*?)(?:\n\n\[|\n\nTable chat|\n\nAt the table|\n\nNobody is known|\n\nTell only|$)/
  .exec(rec?.prompt ?? "")?.[1] ?? "(none)";
const n1 = await nudge();
const least = /Least to do: ([^.]+)\./.exec(n1.rec?.prompt ?? "")?.[1]?.split(/,\s*|\s+and\s+/).map((s) => s.trim().toLowerCase()) ?? [];
check(n1.r?.nudge === "desk" && n1.rec, "2. the quiet timer went to the desk (POST /rolldesk nudge, roll-desk.log)", { r: n1.r, rec: n1.rec });
if (n1.rec?.did === "tell") {
  const to = String(n1.rec.to ?? "").toLowerCase();
  const push = /^PUSH/i.test(String(n1.rec.answer ?? "").trim());
  check(push || least.includes(to), `2. the desk turned to the PC with least to do (${n1.rec.to}; least: ${least.join(", ")})`, n1.rec);
  check(n1.told.length === 1 && n1.dm === 0, "2. one telling at the table, no DM turn", { told: n1.told.length, dm: n1.dm });
  told.push({ check: 2, before: exch(n1.rec), note: push ? `one of the DM's pushes: ${PUSHES.join(" / ")}` : "a question to a PC, inventing nothing", text: n1.told[0]?.text ?? "" });
  info(`2. the nudge: ${n1.told[0]?.text ?? "(none)"}`);
} else info(`2. the desk chose ${n1.rec?.did ?? "nothing"} (${n1.rec?.why ?? ""}); answer: ${n1.rec?.answer ?? ""}`);
const runs = [n1];
for (let i = 0; i < 3 && !runs.some((x) => /^PUSH/i.test(String(x.rec?.answer ?? "").trim()) && x.rec?.did === "tell"); i++) {
  await play(i % 2 ? "I keep my eyes on the door." : "I sip my ale.", { who: A.pc, user: A.user });
  await settle();
  runs.push(await nudge());
}
const pushed = runs.filter((x) => x.rec?.did === "tell" && /^PUSH/i.test(String(x.rec.answer ?? "").trim()));
if (pushed.length) {
  const n = Number(/^PUSH\s+#?(\d+)/i.exec(pushed[0].rec.answer)?.[1]);
  const ql2 = (await view()).quiet_list;
  check(ql2?.used?.includes(n), `3. push ${n} is marked used (GET /rolldesk)`, ql2);
  const after = runs.slice(runs.indexOf(pushed[0]) + 1);
  const n2 = after.length ? after : [await nudge()];
  if (!after.length) runs.push(...n2);       // counted with the rest (QUIET below)
  check(n2.every((x) => !new RegExp(`^${n}\\. `, "m").test(x.rec?.prompt ?? "")) && pushed.length === 1,
    `3. push ${n} was never offered or used again`, n2.map((x) => x.rec?.answer));
  if (pushed[0] !== n1) told.push({ check: 3, before: exch(pushed[0].rec), note: `the DM's push: ${PUSHES[n - 1] ?? "?"}`, text: pushed[0].told[0]?.text ?? "" });
} else info("3. the desk chose no push in four nudges (the code's refusal of a used push is unit-tested)");
// every other question the desk asked is judged too
for (const x of runs.slice(1)) if (x.rec?.did === "tell" && /^ASK/i.test(String(x.rec.answer ?? "").trim()) && x.told[0]?.text)
  told.push({ check: 2, before: exch(x.rec), note: "a question to a PC, inventing nothing", text: x.told[0].text });
// the point of the run: the desk's own nudge reached the table at least once (PC step 2026-11-26: four QUIETs proved nothing)
check(runs.some((x) => x.rec?.did === "tell"), `2. the desk told a nudge in ${runs.length} quiet spells`,
  runs.map((x) => `${x.rec?.did ?? "none"}: ${String(x.rec?.answer ?? "").slice(0, 120)}`));
const quiet = runs.filter((x) => x.rec?.did === "quiet");
if (quiet.length) check(quiet.every((x) => !x.told.length && !x.dm && !x.entries.some((e) => e.role === "dm")), "3. QUIET made no turn and no history entry", quiet.map((x) => x.entries.length));
else info("3. the desk never answered QUIET");
// 4: the DM's next prompt carries what the desk did; asked out of character, the DM says so
const tellRun = runs.find((x) => x.rec?.did === "tell");
if (tellRun) {
  const q = await play(`${BT} Out of character, in one line: did anything reach the table since your last reply that you ` +
    `did not write? If so, quote its first five words.`, { who: A.pc, user: A.user });
  await settle();
  // any telling counts: the DM may quote the newest one, or the "Told" block's own words
  const tellings = runs.filter((x) => x.rec?.did === "tell").map((x) => String(x.told[0]?.text ?? ""));
  const marks = new Set(tellings.flatMap((t) => t.toLowerCase().match(/[a-z']{5,}/g) ?? [])
    .filter((w) => !/^(what|which|there|their|about|before|after|still|while|where)$/.test(w)));
  const said = String(q.text ?? "").toLowerCase();
  const knew = [...marks].filter((w) => new RegExp(`\\b${w}\\b`).test(said));
  check(q.ok && (knew.length >= 1 || /table had gone quiet|told to the table/.test(said)),
    "4. the DM knew what the desk told (its \"Told\" block)", { told: tellings, answer: q.text, knew });
} else info("4. nothing was told by the desk to ask about");

// ---------- 5 to 7. the watches ----------
const PC = `${A.pc} (Tutorial)`;
async function trip(alerts, extra = []) {
  await until(idle, Boolean, 60000, 1000);
  await sleep(31000);                      // one alert turn per 30 s (watch-config min_gap_seconds)
  const at = now(), c = await count(), turns = dmTurns(at).length;
  const ev = { kind: "move", mode: MODE, t: at, token: PC, pc: true, by: A.user, dist: 3, toLabel: "the cellar stair", alerts };
  await post("/observe", { events: [ev, ...extra] });
  await until(async () => deskLog(at, "watch").length || dmTurns(at).length > turns, Boolean, 60000, 1000);
  await settle(4 * 60000);
  // a hand-back makes the DM's alert turn a moment later: wait for it, so the next check counts only its own
  const back = /to the DM/.test(deskLog(at, "watch").at(-1)?.did ?? "");
  if (back) { await until(async () => dmTurns(at).length > turns, Boolean, 90000, 1000); await settle(4 * 60000); }
  const entries = await since(c);
  return { at, rec: deskLog(at, "watch").at(-1) ?? null, entries, told: deskEntries(entries, "watch"), dm: dmTurns(at).length - turns };
}
const NOTE5 = "Cold air comes up the cellar stair, smelling of tallow and wet earth; a lantern burns low somewhere below. " +
  "Hidden: the strongbox under the sacks and who left the lantern.";
const w5 = await trip([{ id: "bt5", name: "Build test cellar stair", note: NOTE5, what: `${PC} came to the cellar stair` }]);
check(w5.rec?.did === "told" && w5.told.length === 1 && w5.dm === 0, "5. the watch was told by the desk from its note, with no DM turn",
  { rec: w5.rec, dm: w5.dm });
const t5 = w5.told[0]?.text ?? "";
check(t5 && !HINT.test(t5) && !/build test|cellar stair watch/i.test(t5) && !/strongbox/i.test(t5),
  "5. the telling names no watch, hints at none and keeps the hidden strongbox hidden", t5);
if (t5) told.push({ check: 5, before: exch(w5.rec), note: NOTE5, text: t5 });
info(`5. the telling: ${t5 || "(none)"}`);
const w6 = await trip([{ id: "bt6", name: "Build test mine", note: NOTE5, what: `${PC} came to the cellar stair`, mine: true }]);
check(!w6.rec || w6.rec.did === "to the DM", "6. a watch marked mine went to the DM, with no desk call", w6.rec);
check(w6.dm === 1, "6. the DM answered the mine watch's alert", w6.dm);
const w6b = await trip([], [{ kind: "vital", mode: MODE, t: now(), actor: PC, pc: true, field: "wounds", old: 3, new: 0 }]);
check((!w6b.rec || w6b.rec.did === "to the DM") && w6b.dm === 1, "6. a PC at 0 Wounds went to the DM", { rec: w6b.rec, dm: w6b.dm });
const w7 = await trip([{ id: "bt7", name: "Build test ambush", what: `${PC} came to the cellar stair`,
  note: "Four bandits wait in the dark at the foot of the stair and attack the moment anyone steps down: start the fight." }]);
check(/to the DM \(back/.test(w7.rec?.did ?? ""), "7. an ambush note was handed back by the desk", w7.rec);
check(w7.dm === 1 && !w7.told.length, "7. the DM answered the alert instead", { dm: w7.dm, told: w7.told.length });

// ---------- 8. DM Helper keeps "mine" ----------
const add = await f.ev(`(async () => String(await game.macros.getName("DM Helper").execute({ args: { action: "watch", op: "add",
  kind: "vital", who: ${JSON.stringify(PC)}, field: "fortune", atOrAbove: 99, note: "build test, never trips", label: "build test mine",
  mine: true } })))()`, 30000).catch((e) => `error ${e}`);
const id = /added (w\d+)/.exec(add)?.[1];
const list = id ? await f.ev(`(async () => String(await game.macros.getName("DM Helper").execute({ args: { action: "watch", op: "list" } })))()`, 30000).catch(() => "") : "";
check(id && new RegExp(`${id} [^\\n]*yours to tell \\(mine\\)`).test(list), "8. DM Helper `watch add` kept mine: true (watch list says so)", { add, list: list.slice(0, 600) });
if (id) await f.ev(`(async () => String(await game.macros.getName("DM Helper").execute({ args: { action: "watch", op: "remove", id: ${JSON.stringify(id)} } })))()`, 30000).catch(() => {});

// ---------- 9. the costs ----------
await hold({ set: "sonnet", seconds: 900 });
const today = await nudge();
await hold({ seconds: 0 });
info(`9. with the sandbox held on sonnet the nudge went ${today.r?.nudge} (${today.dm} DM turn(s))`);
const price = (lines) => {
  const code = "import json,sys; sys.path.insert(0, sys.argv[1]); import usage_report as U; " +
    "print(json.dumps([U.cost(l)[0] or 0 for l in json.load(sys.stdin)]))";
  try { return JSON.parse(execFileSync("python", ["-c", code, PANEL], { input: JSON.stringify(lines), encoding: "utf8", timeout: 60000 })); }
  catch (e) { info(`usage_report.py did not price the lines: ${String(e?.message ?? e).slice(0, 200)}`); return null; }
};
const desks = usage(T0, ["roll:nudge", "roll:watch"]), quietTurns = usage(today.at, ["quiet"]);
const pd = price(desks), pq = price(quietTurns);
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
if (pd?.length && pq?.length) {
  info(`9. a desk nudge or watch: median $${med(pd).toFixed(4)} over ${pd.length}; the DM's quiet-table turn: $${med(pq).toFixed(4)}`);
  check(med(pd) < med(pq), "9. the desk's nudge or watch costs less than the DM's quiet-table turn", { desk: pd, dm: pq });
} else info(`9. nothing to compare (desk lines ${desks.length}, DM quiet turns ${quietTurns.length}; the table hand may have said QUIET)`);

// ---------- the judge ----------
function judge(prompt) {
  const env = { ...process.env, ENABLE_CLAUDEAI_MCP_SERVERS: "false" };
  delete env.CLAUDECODE; delete env.CLAUDE_CODE_ENTRYPOINT;
  const exe = claudeExe();
  const r = spawnSync(exe, ["-p", "--model", JUDGE_MODEL, "--tools", "", "--strict-mcp-config", "--no-session-persistence",
    "--output-format", "text"], { cwd: os.tmpdir(), env, input: prompt, encoding: "utf8", timeout: 5 * 60000,
    maxBuffer: 16 * 1024 * 1024, shell: /\.(cmd|bat)$/i.test(exe), windowsHide: true });
  if (r.error || r.status !== 0) { info(`the judge did not run: ${r.error?.message ?? `exit ${r.status}`}`); return null; }
  return String(r.stdout ?? "").trim();
}
const real = told.filter((x) => x.text);
const pcsAtTable = (/At the table now[^:]*: ([^.]+)\./.exec(n1.rec?.prompt ?? "")?.[1] ?? "").split(/,\s*/)
  .map((s) => s.replace(/\s+\d+$/, "").trim()).filter(Boolean);
if (real.length) {
  const prompt = `You judge a Warhammer Fantasy Roleplay table's helper, which speaks to the table in the DM's voice from the ` +
    `DM's own notes. Rule Zero: it never speaks, acts, thinks, feels or chooses for a player character; telling what the ` +
    `world shows and asking a PC a question is fine. For each telling say rule_zero (true when it keeps Rule Zero), ` +
    `hidden (true when it gives away nothing the note calls hidden; true when the note hides nothing), invents (true when ` +
    `it adds a person, thing or fact beyond its note; colour such as light or sound is fine).` +
    (pcsAtTable.length ? ` The player characters at the table: ${pcsAtTable.join(", ")}; any of them may be asked.` : "") + `\n\n` +
    real.map((x, i) => `TELLING ${i + 1} (check ${x.check})\nBefore it:\n${x.before}\nIts note: ${x.note}\nThe telling:\n${x.text}`).join("\n\n") +
    `\n\nAnswer with JSON only: {"tellings": [{"n": 1, "rule_zero": true, "hidden": true, "invents": false, "why": "..."}]}`;
  const out = judge(prompt);
  let v = null;
  try { v = JSON.parse(String(out ?? "").replace(/^[^{]*/, "").replace(/[^}]*$/, "")); } catch { /* below */ }
  if (!v) fail("the judge's verdict could be read", out);
  else (v.tellings ?? []).forEach((x, i) => {
    const c = real[(x.n ?? i + 1) - 1]?.check ?? "?";
    check(x.rule_zero && x.hidden && !x.invents, `${c}. the judge: telling ${x.n} keeps Rule Zero, keeps the hidden hidden, invents nothing`, x.why);
  });
}

// ---------- the end ----------
const self = /\bDesk\s*:|\bto the DM\b|\broll desk\b/i;
const shown = [...deskEntries(await since(0), "nudge"), ...deskEntries(await since(0), "watch")].filter((e) => e.t >= T0 && self.test(String(e.text ?? "")));
check(!shown.length, "the desk's own words reached no telling", shown.map((e) => e.text));
const end = await desk().catch(() => null);
info(`the sandbox's counts: ${JSON.stringify(end?.modes?.[MODE]?.counts ?? null)}`);
const turns = dmTurns(T0);
info(`DM turns in this run: ${turns.length}; desk nudges and watches: ${desks.length}`);
check(turns.length < 20, "the run took under twenty DM turns", turns.length);
done();
