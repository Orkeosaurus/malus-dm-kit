// The rules question button (spec #109; brief project-files/briefs/rules-button.md; code malus-narrator rules.js,
// chat-story.js, panel.js, dm-kit/panel/rules_clerk.py, bridge.py GET /rules-quick, check_malus.py): the real test in
// Foundry, for the PC step. Run from the clone's top folder, with no player in the game, after the bridge runs the
// pushed bridge.py (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and the Gamemaster window the pushed module
// (node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale):
//   node dm-kit/build-test/rules-button/test-rules-button.mjs        the brief's checks 1-4 and 6-9 (no DM turn)
//   node dm-kit/build-test/rules-button/test-rules-button.mjs --dm   also 5: "Ask the DM" to the SANDBOX DM, one turn
// It logs "Dustin (Player)" in from a brand-new headless Edge profile and drives his window: the bar's Rules button, a
// typed question, the one-click questions, "Show the table", a question the books can't answer, a story question,
// /rules in the chat, and the window closed and opened again. Every clerk call is Haiku; the DM gets no turn (checked
// on both conversations) unless --dm. For check 3 it adds one comment line to the DM kit's table-rules.md, so the
// bridge copies it into the clerk's folder as it does for a new table rule, and puts the file back byte for byte once
// the first answer is made again (about two minutes; the bridge copies it back in and the answers follow). Should the
// sync job run in that window, its next run commits the file back as it was.
// The test's own line in dm-kit/panel/rules-gaps.jsonl is moved aside to the temp folder at the end (not deleted);
// every other line stays. Its chat posts stay in the chat (whispers to Dustin (Player), and two "Dustin (Player)
// asked:" answers for everyone). With --dm it makes a sandbox scene the active one for the run (one with his sandbox
// copy when there is one) and puts the old active scene back at the end, also when the run crashes (the world backup
// Start Malus takes covers it). It changes nothing else in the world. Prints PASS / FAIL / INFO lines and exits 1 if
// any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

const PLAYER = "Dustin (Player)";
const BUILD = "rules button #109 2026-12-15";
const BRIDGE = "http://127.0.0.1:30777";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9347;
const SETTLE_MS = 6000;
const ANSWER_MS = 150000;                 // a clerk answer takes 10 to 60 s
const MAKE_MS = 9 * 60000;                // six one-click answers, one at a time
const GAP_S = 11;                         // rules_clerk.USER_GAP is 10 s between two questions from one person
const DM_RULES = path.resolve("dm-kit/table-rules.md");          // the DM kit's, copied in by the bridge when newer
const CLERK_RULES = path.resolve("rules-clerk/table-rules.md");   // the clerk's copy
const TEST_LINE = "<!-- rules button PC test: this line is taken out again at once -->";
const ASIDE = fs.mkdtempSync(path.join(os.tmpdir(), "malus-rules-test-aside-"));
const QUICK_ANSWERS = path.resolve("rules-clerk/quick-answers.json");
const GAPS = path.resolve("dm-kit/panel/rules-gaps.jsonl");
const Q_TYPED = "How does Fortune work?";
// Rules questions no book in the clerk's library covers, tried in turn until the clerk says "That isn't in the rulebooks I
// can open." (Haiku sorts by judgment: on 12-15 it called "How do I play a game of Blood Bowl?" not a rules question.)
const Q_GAPS = ["What are the spells of the Lore of Hashut?", "How do Insanity Points work in 2nd edition WFRP?",
  "What are the rules for playing a Gnome character?"];
const asked6 = [];
const Q_STORY = "What is behind the cellar door?";
const Q_SLASH = "Is Dodge an action?";
const FORGED = "WOMBATFORGERY";
const DM = process.argv.includes("--dm");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));
const list = (a) => (a?.length ? a.join(", ") : "none");

async function bridge(p, body) {
  const r = await fetch(BRIDGE + p, body === undefined ? { cache: "no-store" } : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return r.json();
}
async function waitFor(fn, ms = 15000, step = 500) {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) { try { v = await fn(); if (v) return v; } catch {} await sleep(step); }
  return v;
}
const gapLines = () => { try { return fs.readFileSync(GAPS, "utf8").split("\n").filter((l) => l.trim()); } catch { return []; } };

// ---------- 0. the hidden Claude login and the bridge run the pushed code ----------
const STATE = `(() => ({ ready: !!game?.ready, world: game.world?.id ?? null, self: game.user?.name ?? null,
  players: game.users.filter((u) => u.active && !u.isGM && !u.getFlag("world", "practice")).map((u) => u.name),
  playerId: game.users.getName(${JSON.stringify(PLAYER)})?.id ?? null, build: globalThis.MalusRules?.build ?? null,
  relay: (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.find((u) => u.active && u.isGM))?.name ?? null }))()`;
const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
let C = found.page;
const cv = (expr, ms = 30000) => evaluate(C, expr, ms);
let s = await cv(STATE, 15000);
console.log(`world ${s.world}, this login ${s.self}, players in the game: ${list(s.players)}`);
if (s.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
if (s.players.length) { console.log(`FAIL players are in the game (${list(s.players)}): run this with nobody in`); process.exit(1); }
if (s.build !== BUILD) {
  info("the hidden Claude login runs an older narrator module: reloading it");
  try { await cv("setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch {}
  await sleep(15000);
  const p = await waitFor(async () => { const f = await findGamePage(); return f.page && (await evaluate(f.page, "!!globalThis.MalusRules?.open", 5000)) ? f : null; }, 90000, 1500);
  if (!p) { console.log("FAIL the hidden Claude login did not come back within 90 s"); process.exit(1); }
  C = p.page;
  await sleep(SETTLE_MS);
  s = await cv(STATE, 15000);
}
check(s.build === BUILD, "0. the hidden Claude login runs the pushed rules.js", s.build);
info(`0. answers are whispered and "Show the table" is posted by the ${s.relay} window`);
const quick0 = await bridge("/rules-quick").catch((e) => ({ error: String(e?.message ?? e) }));
check(Array.isArray(quick0?.questions) && quick0.questions.length === 6, "0. the bridge answers GET /rules-quick with six questions (it runs the pushed bridge.py)", quick0);
if (!Array.isArray(quick0?.questions)) { console.log("     restart it with: node dm-kit/build-test/resume-rule/restart-bridge.mjs"); process.exit(1); }
const turns = async () => Object.fromEntries(await Promise.all(["campaign", "tutorial"].map(async (m) => [m, (await bridge(`/state?since=999999&mode=${m}`)).count])));
const turns0 = await turns();
const gaps0 = gapLines().length;
info(`0. the DM conversations hold ${JSON.stringify(turns0)} entries; rules-gaps.jsonl has ${gaps0} line(s)`);
// The DM got no turn from the test: nothing new in either conversation names the test's words. Anything else new (a quiet
// table's nudge while Dustin (Player) sits in the game) is listed, not failed.
const MARKS = [Q_TYPED, ...Q_GAPS, Q_STORY, Q_SLASH, FORGED, "Rules question", "rules clerk", ...quick0.questions.map((q) => q.question)];
async function noTurn(what) {
  const fresh = [];
  for (const m of ["campaign", "tutorial"]) {
    const st = await bridge(`/state?since=${turns0[m]}&mode=${m}`);
    for (const e of st.history ?? []) fresh.push({ mode: m, role: e.role, text: String(e.text ?? "").slice(0, 160) });
  }
  const ours = fresh.filter((e) => MARKS.some((k) => e.text.toLowerCase().includes(k.toLowerCase())));
  check(!ours.length, `${what}: the DM got no turn`, ours);
  if (fresh.length && !ours.length) info(`${what}: ${fresh.length} other new entr${fresh.length === 1 ? "y" : "ies"} in the DM conversations, not from the test: ${JSON.stringify(fresh.map((e) => `${e.mode}/${e.role}`))}`);
}
const claudeBar = await cv(`!!document.querySelector("#malus-voicebar .mdm-v-rules")`, 5000);
check(claudeBar === false, "1. the hidden Claude login has no Rules button", claudeBar);
info("1. the Gamemaster login: the bar is built on every login but Claude's (chat-story.js); Dustin sees it in his window");

// ---------- the player's window ----------
let child = null, dir = null, P = null;
const pv = (expr, ms = 30000) => evaluate(P, expr, ms);
const view = () => pv("globalThis.MalusRules.view()", 5000);
let lastAsk = 0;
async function spaced() { const w = lastAsk + GAP_S * 1000 - Date.now(); if (w > 0) await sleep(w); lastAsk = Date.now(); }
async function typed(q) {
  await spaced();
  await pv(`MalusRules.type(${JSON.stringify(q)})`, 10000);
  return waitFor(async () => { const v = await view(); return v?.current?.question === q && !v.waiting ? v.current : null; }, ANSWER_MS, 1500);
}

// --dm: the table on a sandbox scene for the run, so "Ask the DM" reaches the sandbox DM; the old one back at the end.
const TO_SANDBOX = `(async () => {
  const ok = (x) => x.getFlag("world", "tutorial") && !x.getFlag("world", "buildBin") && !x.getFlag("world", "inViewTest");
  const u = game.users.getName(${JSON.stringify(PLAYER)});
  const his = new Set(game.actors.filter((a) => a.getFlag("world", "tutorialCopy") && u && a.testUserPermission(u, "OWNER")).map((a) => a.id));
  const was = game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name } : null;
  const sc = game.scenes.active && ok(game.scenes.active) ? game.scenes.active
    : game.scenes.find((x) => ok(x) && x.tokens.some((t) => his.has(t.actorId))) ?? game.scenes.find(ok);
  if (!sc) return { error: "no sandbox scene" };
  if (!sc.active) await sc.activate();
  return { was, id: sc.id, name: sc.name, his: sc.tokens.some((t) => his.has(t.actorId)) };
})()`;
let moved = null;
async function sceneBack() {
  if (!moved?.was || moved.was.id === moved.id) return;
  const r = await cv(`(async () => { const x = game.scenes.get(${JSON.stringify(moved.was.id)});
    if (x && !x.active) { await x.activate(); return "active scene back to '" + x.name + "'"; }
    return x ? "'" + x.name + "' is still the active scene" : "the old active scene is gone: left as it is"; })()`, 20000)
    .catch((e) => `the old active scene could not be put back: ${e?.message ?? e}`);
  info(r);
}

try {
  if (!s.playerId) throw new Error(`no user "${PLAYER}" in the world`);
  if (DM) {
    moved = await cv(TO_SANDBOX, 20000);
    if (moved?.error) info(`5. ${moved.error}: check 5 will fail`);
    else info(`5. the sandbox scene "${moved.name}" is the active one for the run${moved.his ? ", with his sandbox copy on it" : " (none holds his sandbox copy)"}`);
  }
  await openPlayer();
  await checks();
} catch (e) {
  fail("the player checks ran", String(e?.stack ?? e?.message ?? e));
} finally {
  await closePlayer();
  await sceneBack();
  const kept = gapLines(), mine = kept.filter((l) => { try { return Q_GAPS.includes(JSON.parse(l).question); } catch { return false; } });
  if (mine.length) {
    fs.writeFileSync(path.join(ASIDE, "rules-gaps-test-lines.jsonl"), mine.map((l) => l + "\n").join(""), "utf8");
    fs.writeFileSync(GAPS, gapLines().filter((l) => !mine.includes(l)).map((l) => l + "\n").join(""), "utf8");
    info(`the test's ${mine.length} line(s) in rules-gaps.jsonl are moved aside to ${ASIDE}; ${kept.length - mine.length} other(s) stay`);
  }
  console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "All checks passed.");
  process.exit(fails ? 1 : 0);
}

async function checks() {
  // ---------- 1. the button on the bar; the old panel's button hidden ----------
  const bar = await pv(`(() => { const b = document.querySelector("#malus-voicebar .mdm-v-rules"), o = document.querySelector("#malus-dm .mdm-rulesbtn");
    return { bar: !!b, title: b?.title ?? null, text: b?.textContent.trim() ?? null, oldPanel: !!o, oldVisible: !!o && o.offsetParent !== null }; })()`, 5000);
  check(bar.bar && bar.text === "Rules" && /Only you see the answer/.test(bar.title), "1. the bar beside the chat shows \"Rules\" on the player login", bar);
  check(!bar.oldVisible, `1. the old panel's Rules button is hidden today (${bar.oldPanel ? "in the panel, not visible" : "no panel on this login"}): the gap this closes`, bar);
  await pv(`document.querySelector("#malus-voicebar .mdm-v-rules").click(), true`, 5000);
  const v1 = await waitFor(async () => { const v = await view(); return v?.open ? v : null; }, 5000);
  check(!!v1 && /Ask the rules clerk/.test(v1.text) && /DM isn't told/.test(v1.text), "1. the button opens the \"Ask the rules clerk\" window", v1);

  // ---------- 2. a typed question: the answer in the window and as a whisper to him alone ----------
  const a2 = await typed(Q_TYPED);
  check(!!a2 && a2.kind === "answer" && /Source:/.test(a2.answer), `2. "${Q_TYPED}" got the clerk's answer with a Source line in the window`, a2);
  if (a2) {
    const w = await cv(`(() => { const m = game.messages.contents.find((m) => m.flags?.world?.malusRulesId === ${JSON.stringify(a2.id)});
      return m ? { whisper: m.whisper, alias: m.speaker?.alias, text: m.flags.world.malusRulesText, gm: !!m.author?.isGM } : null; })()`, 5000);
    check(!!w && JSON.stringify(w.whisper) === JSON.stringify([s.playerId]) && w.alias === "Rules clerk" && w.text?.answer === a2.answer,
      "2. the same answer is a whisper from \"Rules clerk\" to Dustin (Player) alone (no other player login can see it)", w);
  }
  await noTurn("2. the typed question");

  // ---------- 3a. one-click questions answer at once ----------
  info("3. waiting for the six one-click answers (made one at a time by the clerk; up to 9 minutes)");
  const q6 = await waitFor(async () => { const q = await bridge("/rules-quick"); return q.questions.every((x) => x.answer) ? q : null; }, MAKE_MS, 10000);
  check(!!q6, "3. the bridge serves all six one-click answers", (await bridge("/rules-quick")).questions?.map((x) => `${x.key}:${x.answer ? "fresh" : x.made ? "stale" : "none"}`));
  let qa = null;
  try { qa = JSON.parse(fs.readFileSync(QUICK_ANSWERS, "utf8")); } catch {}
  const six = Object.values(qa?.answers ?? {});
  check(six.length === 6 && six.every((a) => /Source:/.test(a.answer)), "3. rules-clerk/quick-answers.json holds six answers, each with a Source line",
    qa ? { answers: six.map((a) => a.answer.slice(0, 60)), failed: qa.failed } : "no file");
  if (Object.keys(qa?.failed ?? {}).length) info(`3. failed one-click questions: ${JSON.stringify(qa.failed)}`);
  await pv("MalusRules.close(), MalusRules.open(), true", 5000);
  const labels = await waitFor(async () => { const v = await view(); return v?.quick?.length === 6 ? v.quick : null; }, 10000);
  check(!!labels, "3. the window shows six one-click buttons", labels ?? (await view())?.quick);
  const click = await pv(`(async () => { const t = performance.now(); await MalusRules.quick("turn"); return { ms: Math.round(performance.now() - t), cur: MalusRules.view().current }; })()`, 15000);
  check(click?.ms < 1000 && click.cur?.quick && /Source:/.test(click.cur.answer ?? ""), `3. "My turn in a fight" answered in ${click?.ms} ms, from the stored answer`, click);

  // ---------- 4. Show the table ----------
  if (a2) {
    await pv(`document.querySelector('#malus-rulesbox [data-open="${a2.id}"]')?.click(), true`, 5000);
    await pv(`MalusRules.act("show")`, 20000);
    const shown = await waitFor(() => cv(`(() => { const m = game.messages.contents.findLast((m) => m.flags?.world?.malusRulesId === ${JSON.stringify(a2.id)} && !m.whisper?.length);
      return m ? { kind: m.flags.world.kind, dm: m.flags.world.malusDM, content: m.content } : null; })()`, 5000), 15000);
    check(!!shown && shown.kind === "help" && shown.dm === true && shown.content.includes(`${PLAYER} asked: ${Q_TYPED}`.replace(/"/g, "&quot;")),
      "4. \"Show the table\" posted the clerk's answer for everyone, under \"Dustin (Player) asked:\", flagged as help", shown);
    const btn = await pv(`[...document.querySelectorAll("#malus-rulesbox [data-act]")].map((b) => b.textContent.trim())`, 5000);
    check(btn.includes("Shown"), "4. the button then reads \"Shown\"", btn);
  }
  // a hand-made relay message with forged text posts nothing of that text
  const forged = await pv(`(async () => {
    const gm = game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.find((u) => u.active && u.isGM);
    const got = {};
    game.socket.on("module.malus-narrator", (m) => { const a = m?.malusApiReply; if (a?.to === game.user.id && /^forge/.test(a.id)) got[a.id] = a.result ?? a.error; });
    const F = ${JSON.stringify(FORGED)};
    game.socket.emit("module.malus-narrator", { malusApi: { id: "forge1", to: gm.id, from: game.user.id, path: "/rules-show", body: { id: "no-such-answer", question: F, answer: F } } });
    game.socket.emit("module.malus-narrator", { malusApi: { id: "forge2", to: gm.id, from: game.user.id, path: "/rules-show", body: { key: "turn", question: F, answer: F, user: F } } });
    await new Promise((r) => setTimeout(r, 6000));
    return got; })()`, 20000);
  const anyForged = await cv(`game.messages.contents.some((m) => String(m.content).includes(${JSON.stringify(FORGED)}))`, 5000);
  check(anyForged === false, "4. a hand-made relay message with forged text posted nothing of that text", forged);
  check(forged?.forge1?.ok === false, "4. ... and one naming no answer of his posted nothing at all", forged);
  const quickShown = await cv(`game.messages.contents.some((m) => !m.whisper?.length && m.flags?.world?.kind === "help" && m.flags.world.malusRulesId === "quick-turn")`, 5000);
  check(forged?.forge2?.ok === true && quickShown, "4. ... and one naming a one-click key posted the stored answer, not the sent words", forged);
  const probe = await (async () => {
    await cv(`(() => { globalThis.__rulesProbe = "none"; game.socket.on("module.malus-narrator", (m, sender) => { if (m?.rulesSenderProbe) globalThis.__rulesProbe = sender ?? "no second argument"; }); return true; })()`, 5000);
    await pv(`game.socket.emit("module.malus-narrator", { rulesSenderProbe: true }), true`, 5000);
    await sleep(2000);
    return cv("globalThis.__rulesProbe", 5000);
  })();
  info(`4. a module socket handler's second argument on the receiving window: ${JSON.stringify(probe)} (Dustin (Player) is ${s.playerId}; for a later look at the relay's "from")`);
  await noTurn("4. Show the table");

  // ---------- 3b. a new table rule: none served, a click asks the clerk, the answers are made again ----------
  const dmOrig = fs.readFileSync(DM_RULES), clerkOrig = fs.readFileSync(CLERK_RULES);
  if (!dmOrig.equals(clerkOrig)) info("3. the clerk's table-rules.md was not yet the DM kit's: the bridge copies the DM kit's in, as it would at the next question");
  const fq = quick0.questions.find((x) => x.key === "fortune").question;
  let restored = false;
  try {
    fs.writeFileSync(DM_RULES, Buffer.concat([dmOrig, Buffer.from(`\n${TEST_LINE}\n`)]));
    const stale = await bridge("/rules-quick");
    check(fs.readFileSync(CLERK_RULES, "utf8").includes(TEST_LINE), "3. the bridge copied the newer table-rules.md into the clerk's folder");
    check(stale.questions.every((x) => x.answer === null && x.made), "3. after the new table rule no one-click answer is served (all stale)",
      stale.questions.map((x) => `${x.key}:${x.answer ? "fresh" : x.made ? "stale" : "none"}`));
    await spaced();
    await pv(`MalusRules.quick("fortune")`, 15000);
    const v3 = await view();
    check(!!v3?.waiting && v3.waiting.question === fq, "3. a click in between asks the clerk instead (the window waits for the clerk)", v3?.waiting ?? v3?.current);
    const a3 = await waitFor(async () => { const v = await view(); return v?.current?.question === fq && !v.waiting && !v.current.quick ? v.current : null; }, ANSWER_MS, 1500);
    check(!!a3 && a3.kind === "answer", "3. ... and its answer came as a whisper, like a typed question", a3);
    const one = await waitFor(async () => { const q = await bridge("/rules-quick"); return q.questions.some((x) => x.answer) ? q : null; }, ANSWER_MS * 2, 5000);
    check(!!one, "3. the clerk makes the one-click answers again for the new rule (the first is in)",
      one?.questions.map((x) => `${x.key}:${x.answer ? "fresh" : "stale"}`));
  } finally {
    fs.writeFileSync(DM_RULES, dmOrig);
    restored = fs.readFileSync(DM_RULES).equals(dmOrig);
  }
  check(restored, "3. the DM kit's table-rules.md is back byte for byte");
  await bridge("/rules-quick");                      // the bridge copies the restored file in
  check(fs.readFileSync(CLERK_RULES).equals(dmOrig), "3. ... and the clerk's copy is the same again");
  const again = await waitFor(async () => { const q = await bridge("/rules-quick"); return q.questions.every((x) => x.answer) ? q : null; }, MAKE_MS, 10000);
  check(!!again, "3. all six one-click answers are served again (those made under the test line were made once more)");

  // ---------- 6. a question the books can't answer: a gap with no name; Check Malus shows it ----------
  let a6 = null, Q_GAP = null;
  const tried6 = [];
  for (const q of Q_GAPS) {
    const a = await typed(q);
    asked6.push(q);
    tried6.push({ question: q, kind: a?.kind ?? null, answer: String(a?.answer ?? "").slice(0, 120) });
    if (a?.kind === "gap") { a6 = a; Q_GAP = q; break; }
    info(`6. "${q}" came back ${a?.kind ?? "with no answer"}, not as a gap: trying the next question`);
  }
  check(!!a6 && /isn.t in the rulebooks I can open/i.test(a6.answer), `6. "${Q_GAP ?? Q_GAPS.at(-1)}" got "That isn't in the rulebooks I can open."`, a6 ?? tried6);
  const g6 = gapLines().slice(gaps0).map((l) => { try { return JSON.parse(l); } catch { return l; } });
  const line = Q_GAP && g6.find((g) => g?.question === Q_GAP);
  check(!!line && Object.keys(line).sort().join() === "date,question" && !JSON.stringify(g6).includes("Dustin") && !JSON.stringify(g6).includes(s.playerId),
    "6. rules-gaps.jsonl gained a line with the date and the question, no name and no user id", g6);
  try {
    const out = execFileSync("python", ["-c", "import sys; sys.path.insert(0, 'dm-kit/panel'); import check_malus as c, json; print(json.dumps(c.check_rules(c.load_config(), {})))"], { encoding: "utf8" });
    const r = JSON.parse(out.trim().split("\n").at(-1));
    check(/questions? the books couldn't answer in the last 14 days/.test(r.detail) && !!Q_GAP && r.detail.includes(Q_GAP) && r.state !== "fail",
      "6. Check Malus's Rules clerk line shows the question the books couldn't answer, and is not red", r);
  } catch (e) { fail("6. Check Malus's rules check ran", String(e?.message ?? e)); }

  // ---------- 7. a story question: "Ask the DM", and no gap ----------
  const n7 = gapLines().length;
  const a7 = await typed(Q_STORY);
  check(!!a7 && a7.kind === "not_rules" && /^I only know the rules/.test(a7.answer), `7. "${Q_STORY}" got "I only know the rules ... Ask the DM."`, a7);
  check(gapLines().length === n7, "7. ... and is not a gap", gapLines().slice(n7));
  const btn7 = await pv(`[...document.querySelectorAll("#malus-rulesbox [data-act]")].map((b) => b.textContent.trim())`, 5000);
  check(btn7.includes("Ask the DM") && !btn7.includes("Show the table"), "7. under it: \"Ask the DM\", and no \"Show the table\"", btn7);

  // ---------- 8. /rules in the chat still works, and shows in the open window ----------
  await spaced();
  const before8 = await pv("game.messages.size", 5000);
  await pv(`ui.chat.processMessage(${JSON.stringify("/rules " + Q_SLASH)}), true`, 10000);
  const a8 = await waitFor(async () => { const v = await view(); return v?.current?.question === Q_SLASH ? v.current : null; }, ANSWER_MS, 1500);
  check(!!a8 && a8.kind === "answer", `8. "/rules ${Q_SLASH}" was answered, and the open window shows it`, a8);
  const typedLine = await pv(`game.messages.contents.slice(${before8}).some((m) => /\\/rules/i.test(m.content))`, 5000);
  check(typedLine === false, "8. the /rules line itself was never posted in the chat", typedLine);
  info("8. the gatekeeper's public answers: their code path is unchanged (rulesMessage public; tools/test/rules.test.mjs)");
  await noTurn("8. /rules and the story question");

  // ---------- 9. close and open again: "Asked tonight" keeps them ----------
  await pv("MalusRules.close(), true", 5000);
  check((await view())?.open === false, "9. the window closes");
  await pv("MalusRules.open(), true", 5000);
  const v9 = await waitFor(async () => { const v = await view(); return v?.open ? v : null; }, 5000);
  const turnQ = quick0.questions.find((x) => x.key === "turn").question;
  const want = [Q_TYPED, turnQ, ...asked6];
  check(!!v9 && want.every((q) => v9.tonight.includes(q)), `9. reopened, "Asked tonight" lists ${want.map((q) => `"${q}"`).join(", ")}`, v9?.tonight);

  // ---------- 5. Ask the DM (the sandbox DM, one turn) ----------
  if (!DM) { info("5. skipped (no --dm): \"Ask the DM\" sends his private line to the sandbox DM, one DM turn"); return; }
  const sandbox = await pv(`!!canvas?.scene?.getFlag?.("world", "tutorial")`, 5000);
  if (!sandbox) { fail("5. Dustin (Player) views a campaign scene: put the table on a sandbox scene first, so the line goes to the sandbox DM"); return; }
  if (!a2) { fail("5. no typed answer to send to the DM"); return; }
  const before5 = await pv("game.messages.size", 5000);
  await pv(`document.querySelector('#malus-rulesbox [data-open="${a2.id}"]')?.click(), true`, 5000);
  await pv(`MalusRules.act("dm")`, 20000);
  const sent = await waitFor(() => pv(`(() => { const m = game.messages.contents.slice(${before5}).find((m) => m.author?.id === game.user.id && m.whisper?.length);
    return m ? { whisper: m.whisper.map((id) => game.users.get(id)?.isGM), content: m.content } : null; })()`, 5000), 15000);
  check(!!sent && sent.whisper.every(Boolean) && sent.content.includes(`Rules question: ${Q_TYPED}`) && sent.content.includes("The rules clerk said:"),
    "5. \"Ask the DM\" sent his private line to the DM with the question and the clerk's answer", sent);
  const btn5 = await pv(`[...document.querySelectorAll("#malus-rulesbox [data-act]")].map((b) => b.textContent.trim())`, 5000);
  check(btn5.includes("Sent to the DM"), "5. the button then reads \"Sent to the DM\"", btn5);
  const back = await waitFor(() => pv(`(() => { const m = game.messages.contents.slice(${before5}).find((m) => m.flags?.world?.malusWhisper && m.whisper?.includes(game.user.id));
    return m ? m.content.replace(/<[^>]+>/g, " ").slice(0, 300) : null; })()`, 5000), 240000, 3000);
  check(!!back, "5. the sandbox DM answered Dustin (Player) privately", back ?? (await bridge("/state?mode=tutorial")).history?.at(-1));
}

async function openPlayer() {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-rules-test-"));
  child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1400,900", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore" });
  const pageAt = async (prefix) => {
    for (let i = 0; i < 60; i++) {
      try { const ps = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
      await sleep(1000);
    }
    throw new Error(`the headless Edge has no page at ${prefix}`);
  };
  const join = await pageAt(`${FOUNDRY}/join`);
  await sleep(2000);
  const joined = await evaluate(join, `(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
    const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
    if (!s) return "no join form at " + location.pathname;
    const o = [...s.options].find((o) => o.value === ${JSON.stringify(s.playerId)} || o.textContent.trim() === ${JSON.stringify(PLAYER)});
    if (!o) return "no ${PLAYER} on the join form";
    if (o.disabled) return "${PLAYER} is already logged in";
    s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(300);
    (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
    return "joining";
  })()`, 30000).catch(() => "");
  if (joined && joined !== "joining") throw new Error(joined);
  P = await pageAt(`${FOUNDRY}/game`);
  let ok = false;
  for (let i = 0; i < 90 && !ok; i++) { ok = await pv(`!!globalThis.game?.ready && globalThis.MalusRules?.build === ${JSON.stringify(BUILD)} && !!game.malusWhisper`, 5000).catch(() => false); if (!ok) await sleep(1000); }
  if (!ok) throw new Error(`${PLAYER} did not reach the game with the pushed rules.js within 90 s`);
  await sleep(SETTLE_MS);
  info(`${PLAYER} is in the game from a fresh headless browser`);
}

async function closePlayer() {
  if (!child) return;
  try {
    const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    const ws = new WebSocket(v.webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
  } catch {}
  try { child.kill(); } catch {}
  await sleep(2000);
  try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); info("the headless player browser is closed and its profile folder deleted"); }
  catch { info(`the headless player browser is closed; its profile folder stays in the temp folder: ${dir}`); }
}
