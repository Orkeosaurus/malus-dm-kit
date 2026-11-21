// The table hand (2026-11-21, brief project-files/briefs/haiku-small-jobs.md "PC step", issue #34): the real test in
// Foundry, for the PC step. Run from the clone's top folder, with no player in the game, after the deploy and a
// bridge restart (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/table-hand/test-hand.mjs                  the seven checks (about 25 Haiku calls, 12 sandbox
//                                                                     DM turns and two five-minute waits: ~35 minutes)
//   node dm-kit/build-test/table-hand/test-hand.mjs --skip-quiet     without check 2 (its two five-minute waits)
//   node dm-kit/build-test/table-hand/test-hand.mjs --only 1,3,6     only those checks (0, the setup, always runs)
//   node dm-kit/build-test/table-hand/test-hand.mjs --keep           leave the test scene for a look (else it is binned)
//   node dm-kit/build-test/table-hand/test-hand.mjs --cleanup        bin a test scene an earlier run left, and stop
// Checks: 1 a test call's real size (stops over 20K tokens); 2 the quiet check, QUIET then NUDGE; 3 music: dread cued
// within 15 s, a calm reply ends it, nothing with the score on hold, no call in a fight; 4 names: a name said to the
// table shows on the token within 15 s, one given in a whisper changes nothing; 5 the scribe's stand-in with the local
// model held off, and the hand-back; 6 a "Today's Weather" post costs no turn and shows in the next digest; 7 the
// Haiku call killed mid-flight: the DM's next reply is on time and nothing is lost.
// What it changes: it makes a sandbox scene "zz Hand test" (flags world.tutorial and world.handTest) with two strangers
// cast by the Scene Maker, makes it the active scene and puts the old one back at the end, then bins the scene into
// "Build bin" (never deletes it). It starts one combat there for check 3 and removes that combat again (a combat is
// not a document the Build bin holds; the DM's own "> Combat: end" removes one the same way). It switches the score's
// hold on for a moment and puts it back as found. The sandbox DM turns are real play in the sandbox (sandbox-log.md and
// the sandbox's scribe notes may change), never the campaign's. Whispers go to Gundrik's login only (Dustin's). The
// scribe treats the local model as off while the test runs (POST /hand-test {hold_local}), and lets go at the end.
// Prints PASS / FAIL / WARN / INFO lines; exits 1 if any check failed.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import {
  PANEL, MODE, sleep, pass, fail, info, check, done, get, post, state, refreshStatus, play, usageLines, foundry,
  preflight, cast, activate,
} from "../fresh-conversation/lib.mjs";

const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const ONLY = has("--only") ? new Set(String(argv[argv.indexOf("--only") + 1] ?? "").split(",").map(Number)) : null;
const want = (n) => (!ONLY || ONLY.has(n)) && !(n === 2 && has("--skip-quiet"));
const warn = (what) => console.log(`WARN ${what}`);
const HAND_LOG = path.join(PANEL, "logs", "hand.log");
const ALERT_LOG = path.join(PANEL, "logs", "alerts.log");
const NOTES = path.join(PANEL, "scribe", "notes");
const SCENE = "zz Hand test";
const BT = "[Build test, from Claude's PC step";
const T0 = Date.now() / 1000;

const size = (p) => { try { return fs.statSync(p).size; } catch { return 0; } };
const since = (p, at) => { try { return fs.readFileSync(p, "utf8").slice(at); } catch { return ""; } };
// wait until test(value) for up to ms; returns {ok, v, s}
async function until(fn, test, ms, step = 1000) {
  const t = Date.now();
  let v;
  while (Date.now() - t < ms) {
    try { v = await fn(); } catch { v = undefined; }
    if (test(v)) return { ok: true, v, s: (Date.now() - t) / 1000 };
    await sleep(step);
  }
  return { ok: false, v, s: ms / 1000 };
}
const handLines = (at) => since(HAND_LOG, at).split(/\r?\n/).filter((l) => l.includes(`${MODE} `));
const dmOf = (r) => r.entries.filter((e) => e.role === "dm").at(-1) ?? null;

// ---------- 0. the table ----------
const pre = await preflight();
let f = pre.f;
const table = pre.table;
const { a: A, b: B } = cast(table);
if (!A || !B) { fail("0. two player logins own a PC (the test plays two PCs)", table.party); done(); }

const sceneJS = (body) => `(async () => { const s = game.scenes.find((x) => x.name === ${JSON.stringify(SCENE)} && x.getFlag("world", "handTest") && !x.getFlag("world", "buildBin")); ${body} })()`;
const binScene = () => f.ev(`(async () => {
  const at = new Date().toISOString().slice(0, 10), out = [];
  const folder = game.folders.find((x) => x.type === "Scene" && x.name === "Build bin")
    ?? await Folder.create({ name: "Build bin", type: "Scene", color: "#5a3a1a", flags: { world: { buildBin: true } } });
  for (const s of game.scenes.filter((x) => x.getFlag("world", "handTest") && !x.getFlag("world", "buildBin"))) {
    if (s.active) continue;
    await s.update({ name: "(bin) " + s.name, folder: folder.id, navigation: false,
      "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by: "table hand test", at } });
    out.push(s.name);
  }
  return out;
})()`);
if (has("--cleanup")) { info(`binned: ${(await binScene()).join(", ") || "nothing (no test scene left)"}`); done(); }

let h = null;
try { h = await get("/hand"); } catch (e) { h = { error: String(e?.message ?? e) }; }
if (!h?.running) { fail("0. the bridge runs this build (GET /hand answers): restart it with node dm-kit/build-test/resume-rule/restart-bridge.mjs", h); done(); }
check(h.config?.on, "0. the table hand is switched on (panel\\hand-config.json)", h.config);
if (!h.config?.on) done();
pass(`0. the bridge has the table hand (${h.calls_this_hour} calls this hour)`);

// hand.js runs on the table GM's window. The Claude login keeps the modules it loaded until it reloads.
const otherGM = table.gms.find((n) => n !== "Claude");
if (otherGM) info(`the table GM is "${otherGM}": that window must have been reloaded (F5) after the deploy, so it runs hand.js`);
else {
  await f.ev("(setTimeout(() => location.reload(), 300), true)").catch(() => {});
  const r = await until(async () => { const g = await foundry(); if (!g.ev) return false; const ok = await g.ev("!!game.ready && !!globalThis.MalusHand"); if (ok) f = g; return ok; },
    (v) => v === true, 90000, 3000);
  check(r.ok, "0. the Claude login reloaded with hand.js (it is the table GM)", r.v);
  if (!r.ok) done();
}
const fresh = await until(() => get("/hand"), (v) => Object.values(v?.table ?? {}).some((t) => t.seen_ago < 12), 30000, 2000);
check(fresh.ok, "0. hand.js tells the bridge who is on the players' map (POST /hand-state)", fresh.v?.table);
if (!fresh.ok) done();

// the test scene, two strangers, made active
const was = table.active;
const made = await f.ev(sceneJS(`
  let x = s;
  if (!x) x = await Scene.create({ name: ${JSON.stringify(SCENE)}, width: 2000, height: 1400, padding: 0, navigation: false, tokenVision: false,
    grid: { type: CONST.GRID_TYPES.GRIDLESS, size: 100, distance: 2, units: "yd" }, flags: { world: { tutorial: true, handTest: true } } });
  if (!game.scenes.active || game.scenes.active.id !== x.id) await x.activate();
  return { id: x.id, tokens: x.tokens.map((t) => t.name) };`));
info(`test scene "${SCENE}" ${made.id}${made.tokens.length ? ` (from an earlier run: ${made.tokens.join(", ")})` : ""}`);
const SM = (a) => f.ev(`(async () => String(await game.macros.getName("Scene Maker").execute({ args: ${JSON.stringify({ space: "sandbox", ...a })} })))()`, 60000);
const YT = (a) => f.ev(`(async () => String(await game.macros.getName("YouTube Music").execute({ args: ${JSON.stringify(a)} })))()`, 60000);
const tokens = () => f.ev(sceneJS(`return s ? s.tokens.map((t) => ({ id: t.id, name: t.name, hidden: t.hidden, displayName: t.displayName })) : null;`));
for (const [as, at] of [["Hooded man", [14, 12]], ["Veiled woman", [26, 12]]]) {          // yards from the top left
  if ((await tokens()).some((t) => t.name === as)) continue;
  const said = await SM({ action: "cast", place: SCENE, who: [{ name: "Human", as, at, hidden: false, side: "neutral" }] });
  info(`cast "${as}": ${said.split("\n")[0]}`);
}
let toks = await tokens();
const hood = toks.find((t) => t.name === "Hooded man"), veil = toks.find((t) => t.name === "Veiled woman");
check(hood && veil && !hood.hidden && !veil.hidden && [30, 50].includes(hood.displayName), "0. two strangers stand on the test map, names readable", toks);
if (!hood || !veil) done();
let rs = await until(() => refreshStatus(MODE), (v) => v?.table?.mode === MODE, 40000, 2000);
check(rs.ok, "0. the bridge sees the table in the sandbox", rs.v?.table);
const seen = await until(() => get("/hand"), (v) => (v?.table?.[MODE]?.scene === SCENE && v.table[MODE].tokens >= 2 && v.table[MODE].seen_ago < 12), 30000, 2000);
check(seen.ok, "0. the bridge knows the two strangers on the players' map", seen.v?.table?.[MODE]);

const hold0 = (await get("/hand")).table?.[MODE]?.score?.hold ?? null;
await post("/hand-test", { hold_local: 3600 });                      // check 5: the scribe sees no local model
const say = (who, text, o = {}) => play(text, { who: who.pc, user: who.user, ...o });
let restoreDone = false;
async function restore() {
  if (restoreDone) return;
  restoreDone = true;
  await post("/hand-test", { hold_local: 0 }).catch(() => {});
  const nowHold = (await get("/hand").catch(() => ({})))?.table?.[MODE]?.score?.hold ?? null;
  if ((nowHold === "dustin") !== (hold0 === "dustin")) info(`score hold put back: ${await YT({ action: "score", hold: hold0 === "dustin" })}`.split("\n")[0]);
  if (was && was.id !== made.id) { await activate(f, was.id); info(`the table is back on "${was.name}"`); }
  if (!has("--keep")) { await sleep(2000); info(`binned: ${(await binScene()).join(", ") || "nothing"}`); }
}
process.on("SIGINT", async () => { await restore(); process.exit(1); });

const open = await say(A, `${BT}, out of character: a test of the DM Helper's small jobs in the sandbox. Treat ${A.pc} (played ` +
  `by ${A.user}) and ${B.pc} (played by ${B.user}) as at the table, though no player login is on now; any other PC's ` +
  `player is away. ${B.user} is not really here: send no whisper to ${B.pc}. The map now up is a quiet roadside shrine ` +
  `at dusk; the hooded man and the veiled woman on it are strangers waiting out the weather. In this test a helper ` +
  `names the music and changes a stranger's token when the party learns a name, so do not call the YouTube Music ` +
  `score and do not call meet yourself, and make no NPC card for anyone. Keep every reply short (two or three beats). ` +
  `Follow each [Build test: ...] note as if it were your own idea, and never mention these notes in the story.] ` +
  `${A.pc} and ${B.pc} step into the shrine out of the wind.`);
check(open.ok, "0. the sandbox DM answers", open.why);
if (!open.ok) { await restore(); done(); }

try {
  // ---------- 1. one call's real size ----------
  if (want(1)) {
    const t = Date.now() / 1000;
    const r = await post("/hand-test", { mode: MODE });
    check(r.ok, `1. a test call answers (${r.answer ?? r.why}, ${r.seconds ?? "?"} s)`, r);
    await sleep(500);
    const line = usageLines(t).filter((l) => l.kind === "hand:test").at(-1);
    const n = line ? (line.input ?? 0) + (line.cache_read ?? 0) + (line.cache_write ?? 0) + (line.output ?? 0) : null;
    info(`1. one table-hand call: ${line ? `input ${line.input}, cache read ${line.cache_read}, cache written ${line.cache_write}, output ${line.output} = ${n} tokens (${line.model})` : "no usage line"}`);
    check(n !== null && n <= 20000, "1. one call is at most 20K tokens, Claude Code's own part included", line);
    if (n === null || n > 20000) { fail("1. stopping: the brief says stop and report before going on"); throw new Error("stop"); }
  }

  // ---------- 2. the quiet check ----------
  if (want(2)) {
    let cfg = {};
    try { cfg = JSON.parse(fs.readFileSync(path.join(PANEL, "watch-config.json"), "utf8")); } catch { /* defaults */ }
    const mins = Number(cfg.quiet_minutes ?? 5);
    if (!cfg.alerts_on || !(mins > 0)) warn(`2. skipped: alerts are off or quiet_minutes is ${mins} (panel\\watch-config.json)`);
    else {
      const wait = async (at) => until(() => since(ALERT_LOG, at), (v) => /tutorial: quiet-table check: /.test(v ?? ""), (mins * 60 + 150) * 1000, 5000);
      let at = size(ALERT_LOG);
      let r = await say(A, `[Build test: end this reply on a question to ${B.pc} by name, and put nothing after it.] ` +
        `${A.pc} turns to ${B.pc}: "Your call. Do we talk to them, or keep to ourselves?"`);
      check(r.ok, "2. a reply that ends on a question to a named PC", r.why);
      info(`2. waiting ${mins} quiet minutes ...`);
      const count = (await state()).count;
      let w = await wait(at);
      const line1 = (w.v ?? "").split(/\r?\n/).find((l) => l.includes("quiet-table check")) ?? "";
      check(/QUIET, no turn/.test(line1), "2. QUIET in alerts.log, no turn for the DM", line1 || "no quiet-table check line");
      await sleep(20000);
      check((await state()).count === count, "2. no DM turn followed the QUIET", (await state()).count - count);

      at = size(ALERT_LOG);
      r = await say(A, `[Build test: this reply is one short calm beat in which nothing happens and nothing is asked of ` +
        `anyone; end it without a question.] ${A.pc} leans back on the bench. "Nothing more to do here, I reckon. I don't know what we do next."`);
      check(r.ok, "2. a reply that ends slack", r.why);
      info(`2. waiting ${mins} quiet minutes again ...`);
      const t2 = Date.now() / 1000;
      w = await wait(at);
      const line2 = (w.v ?? "").split(/\r?\n/).find((l) => l.includes("quiet-table check")) ?? "";
      check(/NUDGE, the DM gets the nudge/.test(line2), "2. NUDGE in alerts.log, the DM gets the nudge", line2 || "no quiet-table check line");
      const nudge = await until(() => usageLines(t2), (v) => (v ?? []).some((l) => l.kind === "quiet"), 180000, 3000);
      check(nudge.ok, "2. the DM had its quiet-table turn", nudge.v?.map((l) => l.kind));
      await until(() => state(), (v) => v && !v.busy, 120000, 3000);
    }
  }

  // ---------- 3. music ----------
  if (want(3)) {
    const score = async () => (await get("/hand")).table?.[MODE]?.score ?? {};
    const sc0 = await score();
    if (sc0.hold) warn(`3. the score is held now (${sc0.hold}): the cue and end checks can only show it holds`);
    // a: plain dread
    let at = size(HAND_LOG), t = Date.now() / 1000;
    let r = await say(A, `[Build test: in this reply the mood turns to plain dread: something is wrong in this shrine and ` +
      `nobody can say what (a silence, a smell, a cold draught); no foe is seen or named.] ${A.pc} looks round the shrine, uneasy.`);
    const dm = r.ok ? dmOf(r) : null;
    check(r.ok, "3. a reply with plain dread in it", r.why);
    let got = await until(() => handLines(at), (v) => (v ?? []).some((l) => /chore score \{"cue": ?"dread"\}/.test(l)), 30000, 1000);
    const chore = (got.v ?? []).find((l) => /chore score/.test(l)) ?? "";
    const named = (got.v ?? []).find((l) => /reply: /.test(l)) ?? "";
    const fromText = dm?.t ? Math.round(Date.now() / 1000 - dm.t) : null;
    info(`3. the helper: ${named.slice(20, 220) || "no reply line"}; the score: ${chore.slice(20, 260) || "no chore"}` +
      (fromText !== null ? ` (${fromText} s after the reply's text reached the table)` : ""));
    const dmScore = usageLines(t).some((l) => Object.keys(l.macros ?? {}).some((k) => /YouTube Music/.test(k)));
    if (dmScore) warn("3. the DM called the YouTube Music macro itself in that turn (its guide says the helper does it)");
    const playing = /layer 1: story music "dread" \(the helper\)/.test(chore), locked = /waiting: sound is locked/.test(chore);
    check(got.ok && (playing || locked || sc0.hold), `3. dread cued by the helper within 15 s of the reply (${got.ok ? `${Math.round(got.s)} s after the reply was read` : "none"})`, chore || named);
    if (got.ok && got.s > 15) fail("3. the cue came later than 15 s", got.s);
    if (locked) warn("3. sound is locked in the Gamemaster window: the cue waits for a click there, so the end check is skipped");
    if (playing) {
      const sc = await until(score, (v) => v?.cue === "dread" && v.by === "hand", 15000, 1000);
      check(sc.ok, "3. the score plays dread, named by the helper", sc.v);
      // b: the moment ends
      at = size(HAND_LOG);
      r = await say(A, `[Build test: in this reply the unease lifts: it was only the wind in a loose shutter; calm is back ` +
        `and the moment is over.] ${A.pc} sits down by the shrine's brazier.`);
      got = await until(() => handLines(at), (v) => (v ?? []).some((l) => /chore score \{"end": ?true\}/.test(l)), 30000, 1000);
      const endLine = (got.v ?? []).find((l) => /chore score/.test(l)) ?? (got.v ?? []).find((l) => /reply: /.test(l)) ?? "";
      check(got.ok && /ended \(the helper: the moment is over\)/.test(endLine), "3. a calm reply ends the helper's music", endLine);
    }
    // c: with the score on hold nothing changes
    if (!sc0.hold) {
      info(`3. ${(await YT({ action: "score", hold: true })).split("\n")[0]}`);
      await until(score, (v) => v?.hold === "dustin", 15000, 1000);
      at = size(HAND_LOG);
      const before = await score();
      r = await say(A, `[Build test: in this reply the dread comes back: the silence returns and the cold draught with it; ` +
        `no foe is seen or named.] ${A.pc} stands again.`);
      await sleep(20000);
      const lines = handLines(at);
      const after = await score();
      const answer = (l) => /chore score \{[^}]*\}: (.*)$/.exec(l)?.[1] ?? "";
      check(!lines.some((l) => /chore score/.test(l) && !answer(l).startsWith("held:")) && after.cue === before.cue,
        "3. with the score on hold the helper changes nothing", lines.join("\n") || after);
      info(`3. ${(await YT({ action: "score", hold: false })).split("\n")[0]}`);
    }
    // d: in a fight no call is made
    const fight = await f.ev(sceneJS(`
      const t = s.tokens.find((x) => x.name === "Hooded man") ?? s.tokens.contents[0];
      const c = await Combat.create({ scene: s.id, active: true, flags: { world: { handTest: true } } });
      await c.createEmbeddedDocuments("Combatant", [{ tokenId: t.id, sceneId: s.id, actorId: t.actorId }]);
      await c.startCombat();
      return c.id;`));
    info(`3. a test combat started (${fight})`);
    const sees = await until(() => refreshStatus(MODE), (v) => v?.fight === true, 20000, 1000);
    check(sees.ok, "3. the bridge sees the test fight", sees.v?.table);
    await sleep(3000);
    at = size(HAND_LOG); t = Date.now() / 1000;
    r = await say(A, `[Build test: a test fight is on the tracker; describe one short beat and use no Combat lines.] ${A.pc} raises a fist.`);
    await sleep(15000);
    const fl = handLines(at);
    check(fl.some((l) => /reply: \(no answer\) -> skipped: a fight is on/.test(l)) && !usageLines(t).some((l) => l.kind === "hand:reply"),
      "3. in a fight the helper makes no call", fl.join("\n") || "no hand.log line");
    await f.ev(`(async () => { const c = game.combats.get(${JSON.stringify(fight)}); if (c) await c.delete(); return !!c; })()`);
    await sleep(5000);
  }

  // ---------- 4. names ----------
  if (want(4)) {
    let at = size(HAND_LOG);
    let r = await say(A, `[Build test: in this reply the hooded man on the map tells the whole party, out loud, that his ` +
      `name is Jory Haslich; it is a made-up name for this test.] ${A.pc} asks the hooded man who he is.`);
    check(r.ok, "4. a reply in which a stranger gives his name to the table", r.why);
    const t = Date.now();
    const shown = await until(tokens, (v) => (v ?? []).some((x) => x.id === hood.id && /Jory/.test(x.name)), 30000, 1000);
    const lines = handLines(at);
    info(`4. ${lines.filter((l) => /meet|reply: /.test(l)).map((l) => l.slice(20, 220)).join(" | ") || "no hand.log line"}`);
    check(shown.ok && (Date.now() - t) / 1000 <= 16, `4. the hooded man's token shows the name within 15 s (${shown.ok ? `${Math.round(shown.s)} s` : "not at all"})`, shown.v?.find((x) => x.id === hood.id));
    check(lines.some((l) => /chore meet/.test(l)), "4. it was the helper's meet", lines.join("\n"));
    // the same in a whisper: nothing changes
    at = size(HAND_LOG);
    r = await say(A, `[Build test: answer in a whisper to ${A.pc} only: the veiled woman tells ${A.pc}, out of earshot of the ` +
      `others, that her name is Wenna Strobl; the public part of your reply says only that she leans close to ${A.pc}.] ` +
      `Quietly, to the veiled woman: and who are you?`, { kind: "whisper", userId: A.id });
    check(r.ok, "4. a whisper exchange in which the veiled woman gives her name", r.why);
    await sleep(20000);
    toks = await tokens();
    const v2 = toks.find((x) => x.id === veil.id);
    check(v2?.name === "Veiled woman" && !handLines(at).some((l) => /meet/.test(l)), "4. a name given in a whisper changes nothing", v2);
  }

  // ---------- 5. the scribe's stand-in ----------
  if (want(5)) {
    const notes = () => fs.existsSync(NOTES) ? fs.readdirSync(NOTES).filter((n) => /^tutorial-.*\.md$/.test(n))
      .map((n) => ({ n, m: fs.statSync(path.join(NOTES, n)).mtimeMs, s: fs.statSync(path.join(NOTES, n)).size })) : [];
    const newest = () => notes().sort((x, y) => y.m - x.m)[0] ?? null;
    const standin = () => usageLines(T0).filter((l) => l.kind === "hand:scribe");
    let got = { ok: standin().length > 0 };
    if (!got.ok) {
      const long = Array.from({ length: 6 }, (_, i) => `${A.pc} reads the ${["first", "second", "third", "fourth", "fifth", "sixth"][i]} ` +
        "votive plaque on the shrine wall aloud, slowly, tracing each worn letter with a finger and asking what the old prayers mean, " +
        "who left them, and whether the shrine's keeper still comes by in the evenings to light the lamps and sweep the step.").join(" ");
      const r = await say(A, `[Build test: answer with one calm beat.] ${long}`);
      check(r.ok, "5. a long exchange for the scribe", r.why);
      info("5. waiting for the scribe's stand-in (the local model is held off; it waits three minutes first) ...");
      got = await until(standin, (v) => (v ?? []).length > 0, 6 * 60000, 5000);
    }
    const last = standin().at(-1);
    check(got.ok, "5. the stand-in kept the scribe's notes with the local model off", last ?? "no hand:scribe line");
    const nb = newest();
    check(!!nb && nb.m / 1000 >= T0, `5. the sandbox's notes file changed (${nb ? `${nb.n}, ${nb.s} bytes` : "none"})`, nb);
    await post("/hand-test", { hold_local: 0 });
    const hs = (await get("/hand")).standin;
    if (!hs?.local_ready) info("5. the local model isn't running on this PC now (it starts when the graphics card has room), so the hand-back was proved in the cloud tests only");
    else {
      const n0 = standin().length, m0 = newest()?.m ?? 0;
      const r = await say(A, `[Build test: answer with one calm beat.] ${A.pc} reads every plaque again, one by one, aloud, from the first to the sixth, asking the same questions as before about the prayers, the people who left them and the keeper who lights the lamps.`.repeat(3));
      check(r.ok, "5. another long exchange", r.why);
      const back = await until(() => newest()?.m ?? 0, (v) => v > m0, 4 * 60000, 5000);
      check(back.ok && standin().length === n0, "5. with the local model ready again, the next notes pass is the local model's", { stand_in_calls: standin().length - n0 });
    }
  }

  // ---------- 6. a post no person typed ----------
  if (want(6)) {
    const pageSays = await f.ev(`(async () => { const { machinePost } = await import("/modules/malus-narrator/chat-kind.js");
      return { weather: machinePost({ speaker: { alias: "Today's Weather" }, content: "Rain" }, { name: "Gamemaster" }),
               typed: machinePost({ speaker: { alias: "Gamemaster" }, content: "lol" }, { name: "Gamemaster" }) }; })()`);
    check(pageSays?.weather === true && pageSays?.typed === false, "6. in Foundry, a \"Today's Weather\" post is machine and a typed line is not", pageSays);
    const count = (await state()).count, t = Date.now() / 1000;
    const text = "Light rain, 9 C, wind from the west (build test)";
    await post("/say", { mode: MODE, kind: "chat", story_box: true, chat: text, author: "Gamemaster as Today's Weather", machine: true,
      speaker: "Today's Weather", text: `[OOC chat] Gamemaster as Today's Weather: ${text}` });
    await sleep(15000);
    const st = await state();
    check(st.count === count && !st.busy && !usageLines(t).some((l) => !String(l.kind).startsWith("hand:")), "6. the post cost the DM no turn", { new_entries: st.count - count, busy: st.busy });
    const dg = await post("/digest", { mode: MODE });
    check((dg.digest ?? "").includes(`Table: Today's Weather: ${text}`), "6. it shows in the next digest as a Table line", dg.digest);
  }

  // ---------- 7. the Haiku call killed mid-flight ----------
  // A catcher starts before the beat: a PowerShell loop that stops the first helper call it sees and prints that
  // process's id. The helper's system prompt is on its command line (table_hand.claude_cmd); the DM's call has no such
  // words. WMI reads the LIKE filter itself, about a tenth of a second a look, so a call of under 2 s is caught; the
  // first PC run (2026-11-21) searched every process from Node each time (about a second) and could find the search's
  // own PowerShell, whose command line held the same words: the script goes in encoded, and PowerShell is left out too.
  if (want(7)) {
    if (process.platform !== "win32") warn("7. skipped: the process list is read with PowerShell (the PC step runs on Windows)");
    else {
      const MARK = "naming the mood for the background music";   // dm-kit/hand/reply.md, first line
      const catcher = (seconds) => {
        const script = [
          `$end = (Get-Date).AddSeconds(${seconds})`,
          `$q = "CommandLine LIKE '%${MARK}%'"`,
          "while ((Get-Date) -lt $end) {",
          "  $ps = @(Get-CimInstance Win32_Process -Filter $q -ErrorAction SilentlyContinue | Where-Object { $_.ProcessId -ne $PID -and $_.Name -notmatch '^(powershell|pwsh)' })",
          "  if ($ps.Count) { foreach ($p in $ps) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue; \"$($p.ProcessId) $($p.Name)\" }; exit 0 }",
          "  Start-Sleep -Milliseconds 50",
          "}",
          "exit 1"].join("\n");
        // -EncodedCommand: no quoting on the way in, and the words are not on this PowerShell's own command line
        const child = spawn("powershell", ["-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")],
          { stdio: ["ignore", "pipe", "ignore"], windowsHide: true });
        let out = "", res = null;
        child.stdout.on("data", (b) => { out += b; });
        const exited = new Promise((r) => child.on("close", (code) => r(res = { code, out: out.trim() })));
        return { exited, done: () => res, stop: () => { try { child.kill(); } catch { /* gone */ } } };
      };
      let stopped = null, broken = false;
      for (let i = 0; i < 3 && !stopped && !broken; i++) {
        const at = size(HAND_LOG);
        const count = (await state()).count;
        const w = catcher(240);
        await sleep(1500);   // PowerShell is up and has made its first look before the beat goes in
        await post("/say", { mode: MODE, kind: "player", text: `[As ${A.pc}, played by ${A.user}] [Build test: one short beat.] ${A.pc} pours a cup of water from the shrine's jug.` });
        const end = Date.now() + 4 * 60000;
        while (Date.now() < end && !w.done()) {
          const st = await state(MODE, count).catch(() => null);
          if (st && !st.busy && st.history.some((e) => e.role === "dm") && handLines(at).some((l) => /reply: /.test(l))) break;   // the call came and went
          await sleep(300);
        }
        if (!w.done()) await Promise.race([w.exited, sleep(2000)]);
        w.stop();
        const r = await w.exited;
        const caught = r.code === 0 ? r.out.split(/\r?\n/)[0] : "";
        if (!caught) info(`7. try ${i + 1}: the helper's call ended before it could be stopped; again`);
        else {
          const got = await until(() => handLines(at), (v) => (v ?? []).some((l) => /reply: /.test(l)), 40000, 1000);
          const line = (got.v ?? []).find((l) => /reply: /.test(l)) ?? "";
          if (/reply: \(no answer\)/.test(line)) stopped = { caught, line };
          else if (got.ok) info(`7. try ${i + 1}: ${caught} was stopped, but its answer was already out (${line.slice(20, 140)}); again`);
          else { fail(`7. the stopped call (${caught}) left no line in hand.log within 40 s`, handLines(at).join("\n") || "hand.log unchanged"); broken = true; }
        }
        await until(() => state(), (v) => v && !v.busy, 180000, 2000);
      }
      if (!stopped && !broken) warn("7. the helper's call was never stopped before it answered (it was too quick), so the kill was not tried mid-flight");
      else if (stopped) {
        pass(`7. the stopped call (${stopped.caught}) is logged as no answer, and nothing came of it: ${stopped.line.slice(20, 160)}`);
        const before = (await state()).count, t = Date.now();
        const r = await say(A, `[Build test: one short beat.] ${A.pc} drinks.`, { timeoutMs: 4 * 60000 });
        const secs = (Date.now() - t) / 1000;
        check(r.ok && secs < 180, `7. the DM's next reply is on time (${Math.round(secs)} s)`, r.why);
        const all = (await state(MODE, 0)).history;
        const hasEarlier = all.some((e) => e.role === "dm" && e.t && e.t * 1000 < t);
        check(hasEarlier && (await state()).count > before, "7. nothing is lost: the earlier replies are all in the history", { count: all.length });
      }
    }
  }
} catch (e) {
  if (String(e?.message) !== "stop") fail("the test itself failed", String(e?.stack ?? e));
} finally {
  const h1 = await get("/hand").catch(() => null);
  if (h1) info(`table hand now: ${h1.calls_this_hour} calls this hour, ${h1.off_menu} answer(s) off the menu, ${h1.chores_waiting} chore(s) waiting`);
  const lines = usageLines(T0).filter((l) => String(l.kind).startsWith("hand:"));
  const tok = lines.reduce((a, l) => a + (l.input ?? 0) + (l.cache_read ?? 0) + (l.cache_write ?? 0) + (l.output ?? 0), 0);
  info(`this run: ${lines.length} table-hand call(s), ${tok} tokens in all; python dm-kit/panel/usage_report.py shows the night`);
  await restore();
}
done();
