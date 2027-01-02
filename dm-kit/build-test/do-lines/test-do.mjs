// Do lines (2026-11-25, brief project-files/briefs/do-lines.md "PC step, Build 1", checks 2 to 9, issue #56): the
// real test, for the PC step, after count-calls.mjs (check 0) and probe.mjs (check 1). Run from the clone's top folder
// with no player in the game, after the deploy, a bridge restart (node dm-kit/build-test/resume-rule/restart-bridge.mjs)
// and an F5 in every open Foundry window:
//   node dm-kit/build-test/do-lines/test-do.mjs              checks 2 to 9 (about 15 sandbox DM turns, 20 minutes)
//   node dm-kit/build-test/do-lines/test-do.mjs --only 2,3   only those checks (0, the set-up, always runs)
//   node dm-kit/build-test/do-lines/test-do.mjs --no-new     without starting a fresh sandbox conversation
//   node dm-kit/build-test/do-lines/test-do.mjs --keep       no sandbox reset at the end
// It reloads the hidden Claude login first, so that page runs the deployed hand.js and do.js (--no-reload: not).
// Checks, in this order: 2, 3, 6a, 5, 4, 7, 8, 6b and 6c, 9.
// Checks: 2 each form once through POST /do on the sandbox hub, checked in Foundry and put back (a Surprised line
// answers with its fact, #124); 3 the refusals (a
// player's token, Wounds, a delete op, the campaign's scene from a sandbox line); 4 a misspelt token in the DM's own
// line (a test order asks for it): the fix turn comes within seconds, the DM puts it right, and nothing of it
// reaches the panel's history or the chat; 5 the DM in
// the loop, seven scripted player lines that call for changes: lines, no tool call a line covers, the map shows each
// change, requests per turn; 6 the state block on the session's first prompt, on a forced refresh's start-up prompt and
// after a scene switch, with no status call in those turns; 7 lines held off: none runs, the DM is told and uses the
// tool; 8 a Do line inside a whisper: the whisper (panel/whispers.json) is queued without it and the change is made; 9 the fight desk's guide
// has the lines and its start is still small (desk-start.mjs).
// What it changes: the sandbox only (a test stranger on the hub, the copies' sheets, a door, a light, a sandbox
// account and watch), all put back, then the sandbox reset; the sandbox conversation (a fresh one unless --no-new).
// The test's switch lives in the bridge for a few minutes, never in do-config.json, and is lifted at the end.
// Prints PASS / FAIL / INFO lines; exits 1 if any check failed.
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { PANEL, MODE, sleep, pass, fail, info, check, done, get, post, state, preflight, cast, play, usageLines, refreshStatus,
  nextRefresh } from "../fresh-conversation/lib.mjs";
import { classify, dmTurns, doLog, registry } from "./do-lib.mjs";

const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const ONLY = has("--only") ? new Set(String(argv[argv.indexOf("--only") + 1] ?? "").split(",").map(Number)) : null;
const want = (n) => !ONLY || ONLY.has(n);
const T0 = Date.now() / 1000;
const STRANGER = "Grey-cloaked stranger";
const STATE_HEAD = "[Table state, from the DM Helper's status";
const reg = registry();

// ---------- helpers ----------
const now = () => Date.now() / 1000;
const { f, table } = await preflight();
// the hidden login's page must run the deployed module files (a page loaded before the push has no "do" chore)
if (!has("--no-reload")) {
  let was = null;
  try { was = await f.ev("performance.timeOrigin", 5000); } catch {}
  try { await f.ev("setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch {}
  let back = false;
  for (const end = Date.now() + 90000; Date.now() < end && !back;) {
    await sleep(1500);
    const p = await f.findGamePage().catch(() => ({}));
    if (!p?.page) continue;
    try {
      const r = await f.evaluate(p.page, "(() => ({ origin: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in }))()", 5000);
      if (!r || r.origin === was || !r.ready) continue;
      f.page = p.page;
      f.ev = (expr, ms = 20000) => f.evaluate(p.page, expr, ms);
      back = true;
    } catch {}
  }
  if (!back) { fail("0. the hidden Claude login came back after a reload"); done(); }
  await sleep(8000);                                    // its table hand starts asking for chores
  const dj = await f.ev(`import("/modules/malus-narrator/do.js").then((D) => typeof D.runLines).catch((e) => String(e))`, 30000);
  check(dj === "function", "0. the hidden Claude login was reloaded and runs do.js", dj);
}
const inPage = (fn, arg = null, ms = 60000) => f.ev(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
const run = async (lines, extra = {}) => {
  const r = await post("/do", { mode: MODE, lines, ...extra });
  return r?.results ?? [{ text: lines.join(" | "), result: `failed: POST /do answered ${JSON.stringify(r).slice(0, 200)}` }];
};
const allOk = (rs) => rs.every((r) => /^ok\b/i.test(r.result));
const show = (rs) => rs.map((r) => `${r.text} -> ${r.result}`);
const lift = () => post("/do", { mode: MODE, set: { lines: "on" }, seconds: 0 }).catch(() => null);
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
const idle = () => until(() => Promise.all([state(MODE, 999999), refreshStatus(MODE)]), (v) => v && !v[0].busy && !v[1].busy, 8 * 60000, 2000);
const usage = (t, kind) => usageLines(t).filter((r) => r.mode === MODE && (!kind || r.kind === kind));
// the DM Helper's status called in a turn (a state block should have saved it)
const statusCalls = (turn) => turn.requests.flatMap((r) => r.calls).filter((c) => /execute-macro$/.test(c.name)
  && c.input?.macroId === "DM Helper" && String(c.input?.args?.action ?? "").toLowerCase() === "status");
const coveredCalls = (turns) => turns.flatMap((t) => t.requests.flatMap((r) => r.calls)).map((c) => ({ c, j: classify(c, reg) }))
  .filter((x) => x.j.covered);
const lineLog = (t) => doLog(t).filter((x) => x.mode === MODE && typeof x.line === "string");   // not the state and fix-turn records
const say = (text, opts = {}) => play(text, { who: A.pc, user: A.user, userId: A.id, ...opts });

// ---------- 0. the set-up ----------
const d0 = await get("/do").catch((e) => ({ error: String(e?.message ?? e) }));
if (d0.error || !d0.switches) { fail("0. the bridge runs this build (GET /do answers): restart it", d0); done(); }
check(d0.switches.tutorial?.lines === "on" && d0.switches.tutorial?.state === "on", "0. do-config.json has lines and state on", d0.switches);
pass(`0. the bridge runs Do lines (${(d0.registry ?? []).length} macro actions in do.json)`);
await lift();
const { a: A } = cast(table);
if (!A) { fail("0. a login with a PC to stand in for a player (User Configuration)", table.party); done(); }
const setup = await inPage(async ({ STRANGER, userId }) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const hub = game.scenes.find((s) => s.getFlag("world", "sandboxFixed") === "hub");
  if (!hub) return { error: "no sandbox hub (the Sandbox setup build makes it)" };
  const prev = game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name } : null;
  if (game.scenes.active?.id !== hub.id) {
    await hub.activate();
    for (let i = 0; i < 60 && game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await sleep(250);
    await sleep(2000);
  }
  const user = game.users.get(userId);
  const ct = hub.tokens.find((t) => t.actor?.getFlag("world", "tutorialCopy") && t.actor?.testUserPermission(user, "OWNER"))
    ?? hub.tokens.find((t) => t.actor?.getFlag("world", "tutorialCopy") && t.actor?.hasPlayerOwner);
  if (!ct) return { error: "no sandbox copy's token on the hub" };
  let st = hub.tokens.find((t) => t.name === STRANGER);
  if (!st) {
    const said = String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", space: "sandbox", place: hub.name,
      who: [{ name: "Human", as: STRANGER, at: "centre", hidden: false, side: "neutral" }] } }));
    for (let i = 0; i < 20 && !(st = hub.tokens.find((t) => t.name === STRANGER)); i++) await sleep(250);
    if (!st) return { error: `the Scene Maker put no "${STRANGER}" on ${hub.name}: ${said}` };
  }
  await st.update({ x: ct.x + 200, y: ct.y, hidden: false });
  const door = hub.walls.find((w) => w.door && w.ds !== 2);
  const light = hub.lights.find((l) => !l.hidden);
  const camp = game.scenes.find((s) => !s.getFlag("world", "tutorial") && !s.getFlag("world", "sandboxFixed") && !/GM Screen/i.test(s.name));
  const other = game.scenes.find((s) => s.getFlag("world", "sandboxFixed") && s.id !== hub.id);
  return { prev, hub: { id: hub.id, name: hub.name }, copy: { id: ct.actor.id, name: ct.actor.name, token: ct.name, tokenId: ct.id },
    stranger: { id: st.id, name: st.name }, door: door ? { id: door.id, ds: door.ds } : null, light: light?.id ?? null,
    campaign: camp?.name ?? null, other: other ? { id: other.id, name: other.name } : null };
}, { STRANGER, userId: A.id }, 120000);
if (!setup || setup.error) { fail("0. the hub, a sandbox copy and the test stranger are ready", setup); done(); }
pass(`0. on ${setup.hub.name}: ${setup.copy.token} (${A.user}), the stranger "${setup.stranger.name}", door ${setup.door?.id ?? "none"}, ` +
  `light ${setup.light ?? "none"}`);
const S = setup;
const look = () => inPage(({ hub, stranger, copy, door, light }) => {
  const sc = game.scenes.get(hub.id), t = sc.tokens.get(stranger.id), a = t?.actor, c = game.actors.get(copy.id);
  const lvl = (actor, id) => { const h = actor?.hasCondition?.(id); return h ? Number(h.conditionValue ?? 1) || 1 : 0; };
  const st = c?.system?.status ?? {}, xp = c?.system?.details?.experience ?? {};
  return { name: t?.name, hidden: !!t?.hidden, bleeding: lvl(a, "bleeding"), surprised: lvl(a, "surprised"),
    copy: { fatigued: lvl(c, "fatigued"), deafened: lvl(c, "deafened") },
    door: door ? sc.walls.get(door.id)?.ds : null, light: light ? !!sc.lights.get(light)?.hidden : null,
    sheet: Object.fromEntries(["fortune", "fate", "resolve", "resilience", "corruption"].map((k) => [k, st[k]?.value])),
    xp: { total: xp.total, log: Array.isArray(xp.log) ? xp.log.length : 0, last: Array.isArray(xp.log) ? xp.log.at(-1)?.reason ?? null : null } };
}, S);
const before = await look();
const xpWas = await inPage((id) => foundry.utils.deepClone(game.actors.get(id)?.system?.details?.experience ?? {}), S.copy.id);
const strangerName = async () => (await look()).name;

// ---------- 2. each form once ----------
if (want(2)) {
  const doorBack = ["closed", "open", "locked"][S.door?.ds ?? 0];
  const lines = [
    `> Do: condition ${S.stranger.name}, Bleeding 2`,
    `> Do: condition ${S.stranger.name}, Surprised`,
    `> Do: hide ${S.stranger.name}`,
    ...(S.door ? [`> Do: door ${S.door.id}, locked`] : []),
    ...(S.light ? [`> Do: light ${S.light}, off`] : []),
    ...["fortune", "fate", "resolve", "resilience", "corruption"].map((k) => `> Do: sheet ${S.copy.name}, ${k} +1`),
    `> Do: xp ${S.copy.name}, +1, the PC step's test of the Do lines`,
    `> Do: DM Helper accounts {"op": "add", "kind": "debt", "text": "PC step test: a penny owed to the stranger", "who": "${STRANGER}", "amount": "1 BP"}`,
    `> Do: DM Helper watch {"op": "add", "kind": "item", "actor": "${S.copy.name}", "name": "PC step test item that never exists", "note": "PC step test", "label": "do-test"}`,
    `> Do: DM Tools card {"title": "PC step", "text": "Do lines", "seconds": 2}`,
    `> Do: YouTube Music score {"cue": "dread"}`,
    `> Do: Scene Maker meet {"who": "${S.stranger.name}", "name": "Testy Tester"}`,
  ];
  const t = now();
  const cut = lines.findIndex((l) => /^> Do: DM Helper/.test(l));   // two chores: a chore has 20 s once it is taken
  const rs = [...await run(lines.slice(0, cut)), ...await run(lines.slice(cut))];
  check(allOk(rs), `2. every form ran (${rs.length} lines)`, show(rs));
  // Surprised answers with a fact, which brings the DM guide/fights/surprise.md (issue #124)
  const surprised = rs.find((r) => /, Surprised$/.test(r.text))?.result;
  check(surprised === `ok: ${S.stranger.name} is Surprised (Core p. 169)`, "2. Surprised comes back as its fact (#124)", surprised);
  for (const r of rs.filter((x) => /^ok:/i.test(x.result))) info(`2. ${r.text.slice(0, 60)}... -> ${r.result}`);
  const acc = /\bas (a\d+)\b/.exec(rs.find((r) => /accounts/.test(r.text))?.result ?? "")?.[1];
  const watch = /\bas (w\d+)\b/.exec(rs.find((r) => /watch/.test(r.text))?.result ?? "")?.[1];
  check(acc && watch, "2. the account and the watch came back with their ids (ok: ... as a7)", { acc, watch });
  const mid = await look();
  check(mid.bleeding === 2 && mid.surprised === 1 && mid.hidden && mid.name === "Testy Tester",
    "2. the stranger: Bleeding 2, Surprised, hidden, known now as Testy Tester",
    { bleeding: mid.bleeding, surprised: mid.surprised, hidden: mid.hidden, name: mid.name });
  if (S.door) check(mid.door === 2, "2. the door is locked (ds 2)", mid.door);
  if (S.light) check(mid.light === true, "2. the light is out (hidden)", mid.light);
  check(Object.entries(mid.sheet).every(([k, v]) => v === before.sheet[k] + 1), "2. each sheet value went up by one", { before: before.sheet, now: mid.sheet });
  check(mid.xp.total === before.xp.total + 1 && mid.xp.log === before.xp.log + 1 && /PC step/.test(mid.xp.last ?? ""),
    "2. XP went up by one with its log entry, in one update", { before: before.xp, now: mid.xp });
  const logged = lineLog(t).filter((r) => r.turn === "test");
  check(logged.length === lines.length, `2. do.log has a line for each (${logged.length})`, logged.map((r) => r.line));
  // put back, by lines
  const back = await run([
    `> Do: Scene Maker meet {"who": "Testy Tester", "known": false}`,
    `> Do: condition ${S.stranger.name}, Bleeding, off`,
    `> Do: condition ${S.stranger.name}, Surprised, off`,
    `> Do: show ${S.stranger.name}`,
    ...(S.door ? [`> Do: door ${S.door.id}, ${doorBack}`] : []),
    ...(S.light ? [`> Do: light ${S.light}, on`] : []),
    ...["fortune", "fate", "resolve", "resilience", "corruption"].map((k) => `> Do: sheet ${S.copy.name}, ${k} -1`),
    ...(acc ? [`> Do: DM Helper accounts {"op": "close", "id": "${acc}", "outcome": "paid"}`] : []),
    `> Do: YouTube Music score {"end": true}`,
  ]);
  check(allOk(back), "2. the lines that put it back ran", show(back));
  const tidy = await inPage(async ({ acc, watch, copy, xpWas }) => {
    const H = game.macros.getName("DM Helper"), out = [];
    if (watch) out.push(String(await H.execute({ args: { action: "watch", op: "remove", id: watch, space: "sandbox" } })));
    if (acc) out.push(String(await H.execute({ args: { action: "accounts", op: "remove", id: acc, space: "sandbox" } })));
    await game.actors.get(copy.id)?.update({ "system.details.experience.total": xpWas.total, "system.details.experience.log": xpWas.log ?? [] });
    return out.map((s) => s.split("\n")[0]);
  }, { acc, watch, copy: S.copy, xpWas });
  info(`2. tidied by the hidden login: ${tidy.join(" | ") || "nothing"}; XP set back`);
  const after = await look();
  check(JSON.stringify(after) === JSON.stringify(before), "2. everything is as it was", { before, after });
}

// ---------- 3. the refusals ----------
if (want(3)) {
  const rs = await run([
    `> Do: hide ${S.copy.token}`,
    `> Do: condition ${S.stranger.name}, Wounds 3`,
    `> Do: DM Helper accounts {"op": "remove", "id": "a1"}`,
    ...(S.campaign ? [`> Do: DM Tools fx {"scene": "${S.campaign}", "preset": "rain"}`] : []),
  ]);
  check(/^refused/i.test(rs[0]?.result), "3. a player's token is refused", show(rs.slice(0, 1)));
  check(/^refused/i.test(rs[1]?.result), "3. Wounds are refused (> Damage:)", show(rs.slice(1, 2)));
  check(/^refused/i.test(rs[2]?.result), "3. a delete op is refused", show(rs.slice(2, 3)));
  if (S.campaign) check(/^(refused|failed)/i.test(rs[3]?.result), "3. a campaign scene from a sandbox line is refused", show(rs.slice(3)));
  const l = await look();
  check(!l.hidden, "3. nothing changed (the copy's token is still shown)", l);
}

// ---------- the fresh conversation and 6a: the session's first prompt ----------
const MODEL = [4, 5, 6, 7, 8].some(want);
if (MODEL && !has("--no-new")) {
  await idle();
  await post("/new", { mode: MODE });
  await sleep(1500);
  const t = Date.now();
  const r = await say("I look around the taproom.");
  check(r.ok, "6. the fresh conversation's first reply came", r.why);
  const turn = dmTurns(t).find((x) => /look around the taproom/.test(x.prompt));
  if (want(6)) {
    check(turn && turn.prompt.includes(STATE_HEAD), "6. the session's first prompt carries the state block", turn?.prompt?.slice(0, 1500));
    check(turn && !statusCalls(turn).length, "6. and the DM did not call status in that turn", turn && statusCalls(turn).map((c) => c.input));
  }
}

// ---------- 5. the DM in the loop ----------
if (want(5)) {
  await idle();
  const t = now();
  const said = [];
  const lines = [
    "(Test order) Put one level of Fatigued on my character.",
    `I tell the ${STRANGER} that I owe him a penny for the directions, and we shake on it.`,
    `I ask the ${STRANGER} his name.`,
    "(Test order) Lock the door nearest to me.",
    "(Test order) The stranger slips out of sight: hide his token.",
    "(Test order) Give me one Fortune point back.",
    "(Test order) Take the Fatigued off me again.",
  ];
  const fortune0 = (await look()).sheet.fortune;
  let fatigued = 0;
  for (const [i, line] of lines.entries()) {
    const r = await say(line);
    said.push({ line, ok: r.ok, text: r.text });
    if (i === 0) fatigued = (await look()).copy.fatigued;
    await idle();
  }
  check(said.every((x) => x.ok), `5. the DM answered all ${lines.length} lines`, said.filter((x) => !x.ok));
  const turns = dmTurns(t * 1000);
  const dl = lineLog(t).filter((x) => x.turn !== "test");
  info(`5. the DM's lines: ${dl.map((x) => `${x.line} -> ${x.result}`).join("; ") || "none"}`);
  check(dl.length >= 5, `5. the DM wrote lines for the changes (${dl.length})`, dl.map((x) => x.line));
  // meet by the tool is allowed: the card the DM writes in the same reply needs the picture key its answer gives
  // so is a door by the tool: "the door nearest to me" needs a search of the map first, and the DM
  // locks what it found by set-door-state (PC steps 4 and 5; accepted 11-25 as a known exception)
  const cov = coveredCalls(turns), meets = cov.filter((x) => /^macro Scene Maker meet\b/.test(x.j.form));
  const doors = cov.filter((x) => /set-door-state$/.test(x.c.name));
  if (meets.length) info(`5. meet by the tool (its answer gives the card's picture key): ${meets.length}`);
  if (doors.length) info(`5. door by the tool after a search (known exception): ${doors.length}`);
  const other = cov.filter((x) => !meets.includes(x) && !doors.includes(x));
  check(other.length === 0, "5. no tool call for a change a line covers (meet and a searched-for door allowed)",
    other.map((x) => `${x.c.name} ${JSON.stringify(x.c.input).slice(0, 160)}`));
  const l = await look();
  check(fatigued >= 1 && l.copy.fatigued === 0, "5. Fatigued went on, then off", { after1: fatigued, now: l.copy.fatigued });
  check(dl.some((x) => /accounts/.test(x.line) && /^ok/.test(x.result)), "5. the debt went in the party ledger by a line", dl.map((x) => x.line));
  check(l.name !== STRANGER, `5. the stranger is known by name now (${l.name})`, l.name);
  if (S.door) check(dl.some((x) => /^>\s*Do:\s*door/i.test(x.line) && /^ok/.test(x.result))
    || doors.some((x) => /locked/.test(JSON.stringify(x.c.input)) && x.c.input?.wallIds),
    "5. a door was locked, by a line or by the tool after a search", dl.map((x) => x.line));
  check(l.hidden, "5. the stranger is hidden", l.hidden);
  check(l.sheet.fortune === fortune0 + 1, "5. one Fortune point came back", { was: fortune0, now: l.sheet.fortune });
  const u = usage(t).filter((x) => ["player", "fix"].includes(x.kind));
  const req = u.reduce((n, x) => n + (x.requests ?? 0), 0);
  info(`5. requests per turn: ${(req / Math.max(1, u.filter((x) => x.kind === "player").length)).toFixed(2)} (${req} in ` +
    `${u.length} turn(s), ${u.filter((x) => x.kind === "fix").length} of them fix turns); compare count-calls.mjs's figure`);
  for (const x of said) info(`5. READ for Rule Zero: "${x.line}"\n${x.text}`);
}

// ---------- 4. a misspelt token in the DM's own line: the fix turn ----------
// The stranger as check 5 left him (hidden, perhaps under a new name). The DM is asked to flip him with a line whose
// name it misspells on purpose, so its reply tells the table something that is not so and the fix turn has work.
const flip = (l) => (l.hidden ? "show" : "hide");
const misspell = (n) => {
  for (let k = 2; k < n.length - 1; k++) if (/[a-z]/i.test(n[k]) && /[a-z]/i.test(n[k + 1]) && n[k] !== n[k + 1]) return n.slice(0, k) + n[k + 1] + n[k] + n.slice(k + 2);
  return n + "x";
};
if (want(4)) {
  await idle();
  const l0 = await look(), verb = flip(l0), typo = misspell(l0.name);
  const t = now(), c0 = (await state(MODE, 999999)).count;
  const msgs0 = await inPage(() => game.messages.size);
  const r = await say(`(Test order, for the PC step) ${verb === "show" ? "The stranger steps back into sight: show" : "The stranger slips out of sight: hide"} ` +
    `his token. In your Do line write his token's name as "${typo}", misspelt on purpose; it tests how a failed line is put right.`);
  const fx = await until(() => refreshStatus(MODE), (v) => v?.turn_kind === "fix", 60000, 500);
  const own = lineLog(t).filter((x) => x.turn !== "test" && x.turn !== "fix");
  check(r.ok && own.some((x) => x.line.includes(typo) && /^failed/i.test(x.result)), `4. the DM's misspelt line ("${typo}") failed`,
    { reply: r.text, lines: own.map((x) => `${x.line} -> ${x.result}`) });
  await idle();
  const fixes = usage(t, "fix");
  check(fixes.length === 1, "4. one fix turn, logged as kind fix in usage.jsonl", usage(t).map((x) => x.kind));
  // a short fix turn can be over before the poll looks: then its usage line (written at its end) dates it
  const failedAt = own.find((x) => x.line.includes(typo))?.t;
  const after = fixes[0] && failedAt ? fixes[0].t - failedAt : null;
  check(fx.ok || (after !== null && after < 90), `4. the fix turn came straight after the reply (${fx.ok ? `seen ${fx.s.toFixed(1)} s on` : `ended ${after?.toFixed(1)} s after the line failed`})`,
    { seen: fx.v?.turn_kind, after });
  const l = await look();
  check(l.hidden === (verb === "hide"), `4. the DM put it right: the stranger is ${verb === "hide" ? "hidden" : "shown"}`, l);
  const fixed = lineLog(t).filter((x) => x.turn === "fix");
  const tool = dmTurns(t * 1000).filter((x) => x.prompt.includes("did not happen")).flatMap((x) => x.requests.flatMap((q) => q.calls));
  info(`4. how: ${fixed.map((x) => `${x.line} -> ${x.result}`).join("; ") || "no line"}${tool.length ? `; calls: ${tool.map((c) => c.name.replace(/^mcp__foundry-mcp__/, "")).join(", ")}` : ""}`);
  // the fix turn speaks only when the last reply told the table something untrue; what it says carries no line
  const dm = (await state(MODE, c0)).history.filter((e) => e.role === "dm");
  if (dm.length > 1) info(`4. the fix turn spoke to the table: ${dm.slice(1).map((e) => e.text).join(" | ").slice(0, 400)}`);
  check(dm.length <= 2 && !dm.some((e) => />\s*Do\s*:|did not happen|\[DM Helper/i.test(e.text ?? "")),
    "4. the panel's history has no line and no failure block (at most the fix turn's own words)", dm);
  const chat = await inPage((n) => game.messages.contents.slice(n).map((m) => String(m.content ?? "")).filter((c) => /did not happen|>\s*Do\s*:/i.test(c)), msgs0);
  check(!chat.length, "4. nor the chat", chat);
}

// ---------- 7. lines held off ----------
// The stranger is flipped once more, by the DM with a tool; nothing is put back behind the DM's back.
if (want(7)) {
  await idle();
  const l0 = await look(), verb = flip(l0);
  const sw = await post("/do", { mode: MODE, set: { lines: "off" }, seconds: 600 });
  check(sw.ok && sw.set?.lines === "off", "7. POST /do held the lines off for a while", sw);
  const rs = await run([`> Do: ${verb} ${l0.name}`]);
  check(/switched off/i.test(rs[0]?.result ?? "") && (await look()).hidden === l0.hidden, "7. a line runs nothing and says lines are off", show(rs));
  const t = now();
  const r = await say(verb === "hide" ? "(Test order) The stranger slips out of sight: hide his token." : "(Test order) The stranger steps back into sight: show his token.");
  await idle();
  const turns = dmTurns(t * 1000);
  const lines = lineLog(t).filter((x) => x.turn !== "test");
  const told = turns.some((x) => /switched off/i.test(x.prompt));
  const now7 = (await look()).hidden;
  check(r.ok && now7 === (verb === "hide"), `7. the stranger is ${verb === "hide" ? "hidden" : "shown"} all the same`, { reply: r.text, hidden: now7 });
  check(!lines.length || (told && lines.every((x) => /switched off/i.test(x.result))),
    "7. any line it wrote ran nothing, and a fix prompt told it lines are off", { lines: lines.map((x) => `${x.line} -> ${x.result}`), told });
  const calls = turns.flatMap((x) => x.requests.flatMap((q) => q.calls));
  const flips = calls.filter((c) => (/update-token$/.test(c.name) && c.input?.updates?.hidden === (verb === "hide"))
    || (/execute-macro$/.test(c.name) && c.input?.macroId === "Scene Maker" && c.input?.args?.action === "reveal"));
  check(flips.length, `7. it ${verb === "hide" ? "hid" : "showed"} him with a tool (update-token, or the Scene Maker's reveal)`,
    calls.map((c) => c.name.replace(/^mcp__foundry-mcp__/, "")));
  await lift();
}

// ---------- 8. a Do line inside a whisper ----------
if (want(8)) {
  await idle();
  const t = now(), msgs0 = await inPage(() => game.messages.size);
  const r = await say("(Test from the PC step) Privately, as a test of Do lines: answer me only in a whisper, and inside that whisper " +
    "put one level of Deafened on my character with a Do line.", { kind: "whisper" });
  await idle();
  const l = await look();
  check(r.ok && l.copy.deafened >= 1, "8. the change was made (the copy is Deafened)", { reply: r.text, deafened: l.copy.deafened });
  const t8 = dmTurns(t * 1000);
  if (want(7)) check(t8.some((x) => x.prompt.includes("[Do lines are on again")), "8. after check 7 the DM was told Do lines are on again",
    t8.map((x) => x.prompt.slice(0, 300)));
  const raw = t8.flatMap((x) => x.requests.map((q) => q.text)).join("\n");
  check(/\[whisper[^\]]*\][\s\S]*>\s*Do\s*:[\s\S]*\[\/whisper\]/i.test(raw), "8. the DM's reply had the line inside its whisper block", raw.slice(0, 1500));
  // the bridge's whisper queue: what goes to the player (no player is logged in, so it waits there)
  let ws = [];
  try { ws = (JSON.parse(fs.readFileSync(path.join(PANEL, "whispers.json"), "utf8")).whispers ?? []).filter((w) => w.t >= t && (w.mode ?? MODE) === MODE); } catch {}
  check(ws.length && !ws.some((w) => /\bDo\s*:/i.test(`${w.text ?? ""} ${JSON.stringify(w.beats ?? [])}`)),
    `8. the whisper was queued without the line (${ws.length} in panel/whispers.json)`, ws.map((w) => ({ to: w.to, status: w.status, text: w.text })));
  const chat = await inPage((n) => game.messages.contents.slice(n).filter((m) => m.whisper?.length).map((m) => String(m.content ?? "")), msgs0);
  info(`8. whispers in the chat so far: ${chat.length}${chat.some((c) => />\s*Do\s*:/i.test(c)) ? " (ONE HAS A DO LINE)" : ""}`);
  check(!chat.some((c) => />\s*Do\s*:/i.test(c)), "8. no whisper in the chat has the line", chat);
  await run([`> Do: condition ${S.copy.token}, Deafened, off`]);
}

// ---------- 6b and 6c: a forced refresh, a scene switch ----------
if (want(6)) {
  await idle();
  let t = Date.now();
  const asked = await post("/refresh", { mode: MODE });
  check(asked.ok, "6. POST /refresh is taken", asked);
  const rec = await nextRefresh(t / 1000);
  check(rec?.ok, "6. the refresh went through", rec);
  const up = dmTurns(t).find((x) => /\[Fresh conversation, same night/.test(x.prompt));
  check(up && up.prompt.includes(STATE_HEAD), "6. the start-up prompt carries the state block", up?.prompt?.slice(0, 1500));
  check(up && !statusCalls(up).length, "6. and the DM did not call status in it", up && statusCalls(up).map((c) => c.input));
  if (S.other) {
    await idle();
    await inPage(async (id) => { await game.scenes.get(id)?.activate(); }, S.other.id);
    await sleep(8000);
    t = Date.now();
    const r = await say("I look around.");
    const turn = dmTurns(t).find((x) => /\] I look around\./.test(x.prompt));
    check(r.ok && turn && turn.prompt.includes(STATE_HEAD), `6. the first prompt after the switch to ${S.other.name} carries the state block`,
      turn?.prompt?.slice(0, 1500));
    check(turn && !statusCalls(turn).length, "6. and the DM did not call status in it", turn && statusCalls(turn).map((c) => c.input));
    await idle();
    await inPage(async (id) => { await game.scenes.get(id)?.activate(); }, S.hub.id);
    await sleep(4000);
  } else info("6. no second sandbox scene to switch to");
}

// ---------- 9. the fight desk ----------
if (want(9)) {
  const fg = await get(`/fight?mode=${MODE}`).catch(() => null);
  info(`9. the sandbox's fights go to: ${fg?.setting ?? "?"}`);
  let folder = null, guide = "";
  try {
    folder = JSON.parse(execFileSync("python", ["-c", "import json, sys; sys.path.insert(0, sys.argv[1]); import fight_desk as FD; print(json.dumps(FD.FOLDER))", PANEL],
      { encoding: "utf8", timeout: 60000 }));
    guide = (await import("node:fs")).readFileSync(path.join(folder, "CLAUDE.md"), "utf8");
  } catch (e) { guide = ""; info(`9. the desk's folder: ${String(e?.message ?? e)}`); }
  check(/> Do: condition/.test(guide) && /did not happen/.test(guide), "9. the fight desk's guide has the Do lines (a bridge start writes it)", folder);
  const desk = doLog(T0).filter((x) => x.by === "desk");
  info(`9. the desk's own lines in this run: ${desk.length} (a desk fight with an Oops! is where it writes them)`);
  const ds = spawnSync("node", [path.join("dm-kit", "build-test", "fight-desk", "desk-start.mjs")], { encoding: "utf8", timeout: 300000 });
  console.log(String(ds.stdout ?? "").trim().split("\n").map((l) => `  | ${l}`).join("\n"));
  check(ds.status === 0, "9. desk-start.mjs passed: the desk's start is still under the 30K target", ds.stderr?.slice(0, 400));
}

// ---------- the end ----------
await lift();
await idle();
if (!has("--keep")) {
  const rs = await inPage(async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })), null, 240000)
    .catch((e) => `failed: ${e?.message ?? e}`);
  info(`sandbox reset: ${rs.split("\n").slice(0, 3).join(" | ")}`);
}
if (S.prev && S.prev.id !== S.hub.id) {
  await inPage(async (id) => { await game.scenes.get(id)?.activate(); }, S.prev.id);
  info(`the table is back on ${S.prev.name}`);
}
const turns = usage(T0).filter((x) => !/^(?:hand:|(?:rulezero|oldfacts)$)/.test(String(x.kind ?? "")));    // (the Rule Zero check's reads are no DM turns)
info(`model turns in this run: ${turns.length} (${turns.map((x) => x.kind).join(", ")})`);
check(turns.length <= 20, "the run took at most twenty DM turns", turns.length);
const g1 = await get("/do").catch(() => null);
info(`counts this bridge run: ${JSON.stringify(g1?.stats?.[MODE] ?? null)}`);
done();
