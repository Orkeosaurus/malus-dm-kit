// The rehearsal's evening at the table (brief project-files/briefs/campaign-rehearsal.md, decisions 4 to 6). Two halves:
//
//   evening(io, cast)     the loop: what the bridge and the windows show, each stand-in's turn, the part the evening is in
//                         (evening.mjs), the stop. It touches nothing but `io`, so tools/test/campaign-rehearsal.test.mjs plays
//                         a whole made-up evening through it.
//   realTable(...)        that `io` on the PC: the bridge's campaign mode, the hidden Claude login's recorder, one headless
//                         window a player, heads.py for what the players think.
//
// It runs only between rehearse.mjs's save and its restore: everything here writes to the campaign.
import { spawn } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { BRIDGE, get, KIT, PANEL, post, sleep, state, usageLines, foundry } from "../fresh-conversation/lib.mjs";
import { PYTHON } from "../game-programs.mjs";
import { playerWindow } from "../player-window.mjs";
import { ENTER, GOALS, next, stopNow } from "./evening.mjs";
import { TITLE_MARK } from "./keep.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODE = "campaign";
export const FIRST_PORT = 9361;                    // the players' windows: this one and those after it
const QUIET_S = 90;                              // a table where nothing happens for this long: each player looks up again
const firstName = (n) => String(n ?? "").trim().split(/\s+/)[0].toLowerCase();

// ---------- the loop ----------
// io: { now() (seconds), sleep(s), random(), state(since), recorder(), look(h), act(h, action), quiz(h, fill), turn(h, news),
//       did(h, action, result), goals(list), readyCheck(), awards(), approve(view), sheets(), files(), stopAsked() }
// cast: [{ login, pc, ... }]. -> the facts grade.mjs reads, less what only the files can tell. notes go in the report;
// errors, whose words may quote the story, only in the story's folder.
export async function evening(io, cast, say = () => {}) {
  const t0 = io.now(), f = { parts: [], missed: [], notes: [], errors: [], stopped: null, unanswered: 0, waits: {}, history: [], actions: [], events: [], seen: {}, rolls: 0, fight: null,
    xp: { rows: [], before: await io.sheets(), held: {}, after: {}, told: false, from: null, to: null } };
  const hands = cast.map((c) => ({ ...c, seen: [], note: "", next: null, notBefore: 0, busy: false, lastNew: t0, lost: 0, turns: 0, sheet: "", readyAt: null }));
  const lead = hands[0], minutes = (t) => (io.now() - t) / 60;
  let cur = null, since = 0, turns = 0, errors = 0, asked = null, changed = t0, idle = true, agreed = false, begun = false, session = null, over = null, rolledAt = null, mute = 0;

  async function act(h, action) {
    const result = String(await io.act(h, action).catch((e) => `failed: ${e.message}`));
    f.actions.push({ t: io.now(), login: h.login, pc: h.pc, action, result });
    if (/^rolled: (?!.*\battack)/i.test(result) && f.fight !== "on") rolledAt = io.now();             // a test, not an attack
    await io.did(h, action, result);
    return result;
  }
  async function approve() {
    const view = await io.awards(), names = Object.keys(f.xp.before);
    f.xp.held = await io.sheets();
    f.xp.rows = view.rows.map((r) => ({ kind: r.kind, amount: r.amount, pc: names.find((n) => firstName(n) === firstName(r.pc)) ?? r.pc }));
    f.xp.from = io.now();
    const got = await io.approve(view).catch((e) => ({ ok: false, error: e.message }));
    if (!got?.ok || got.failed?.length) {
      f.notes.push(`award: ${got?.failed?.length ? `${got.failed.length} rows did not reach a sheet` : "Approve was refused"}`);
      f.errors.push(`Approve: ${JSON.stringify(got?.failed?.length ? got.failed : got?.error ?? got)}`);
    }
    await io.sleep(3);
    f.xp.after = await io.sheets();
    f.xp.to = io.now();
  }
  async function enter(part) {
    if (cur) f.parts.push({ part: cur.part, turns: cur.turns, minutes: minutes(cur.t) });
    say(`${part}${cur ? ` (after ${turns} DM replies, ${Math.round(minutes(t0))} minutes)` : ""}`);
    cur = part === "done" ? null : { part, t: io.now(), turns: 0, since: 0, nudged: [] };
    if (!cur) return;
    await io.goals(GOALS[part]);
    if (part === "award") await approve();
    if (ENTER[part]) await act(lead, ENTER[part]);
  }
  function hear(e) {
    f.history.push(e);
    changed = io.now();
    if (e.role === "dm") {
      if (!e.follows) { turns++; cur.turns++; cur.since++; }               // one reply may come in two pieces
      asked = null;
      if (rolledAt) { f.rolls++; rolledAt = null; }
      if (f.xp.from && /\bXP\b|\bexperience\b/i.test(e.text)) f.xp.told = true;
    } else if (e.role === "error") { errors++; asked = null; } else if (e.role === "player" || e.role === "roll") asked ??= io.now();
  }
  async function turn(h, look) {
    h.busy = true; h.next = null;
    const seen = h.seen.splice(0), note = h.note, cards = [...look.popups, ...look.cards];
    h.note = "";
    try {
      if (h.turns++ % 4 === 0) h.sheet = String(await io.act(h, { sheet: true }).catch(() => h.sheet)).replace(/^opened your sheet: /, "");
      const press = cards.length ? ` Buttons on cards and popups on your screen (press one with {"answer": "<its label>"}): ${cards.join(", ")}.` : "";
      const now = look.turn ? ` The fight banner on your screen: ${look.turn}.${look.mine ? " It is your turn in the fight: act now, and end your turn when you are done." : ""}` : "";
      const { action = { wait: 20 }, why } = await io.turn(h, { seen, sheet: h.sheet, buttons: look.buttons, note: `${note}${now}${press}`.trim() });
      if (/^no answer/.test(why)) { mute++; f.errors.push(`${h.login}: ${why}`); } else mute = 0;
      if ("wait" in action) { f.waits[h.login] = (f.waits[h.login] ?? 0) + 1; h.notBefore = io.now() + Math.min(Number(action.wait) || 20, 120); return; }
      const result = await act(h, action);
      h.note = `Your last action (${Object.keys(action)[0]}): ${result}.`;
      if (/^(refused|failed)/.test(result)) h.next = io.now() + 5;
    } catch (e) { mute++; f.errors.push(`${h.login}: ${e.message}`); say("a player's turn did not work"); } finally { h.busy = false; h.lastNew = io.now(); }
  }
  async function player(h) {
    const look = await io.look(h).catch(() => null), now = io.now();
    h.lost = look ? 0 : h.lost + 1;
    if (!look) return;
    const [lo, hi] = cur.part === "fight" ? [3, 10] : [8, 20], soon = () => now + lo + io.random() * (hi - lo);
    if (look.ready) { h.readyAt ??= now + 2 + io.random() * 4; if (now >= h.readyAt) { h.readyAt = null; await act(h, { answer: "Ready" }); } }
    if (look.quiz) f.actions.push({ t: now, login: h.login, pc: h.pc, action: { answer: "the table's quiz" }, result: await io.quiz(h, h === lead) });
    if (look.mine && !h.mine) h.next ??= soon();                         // "Your turn" came up: a player looks up
    h.mine = !!look.mine;
    if (look.seen.length) {
      h.seen.push(...look.seen); (f.seen[h.login] ??= []).push(...look.seen); h.lastNew = now;
      h.next ??= Math.max(soon(), h.notBefore);
    } else if (h.next === null && look.buttons.length) h.next = soon();
    else if (h.next === null && idle && now - Math.max(h.lastNew, changed) > QUIET_S) { h.note = `${h.note} Nothing new for ${Math.round(now - changed)} seconds.`.trim(); h.next = now; }
    if (h.next !== null && now >= h.next && (idle || look.buttons.length)) turn(h, look);
  }

  async function round() {
    let st = await io.state(since).catch(() => null);
    if (st && st.count < since) { since = 0; st = await io.state(0).catch(() => null); }        // a fresh conversation began
    if (st) {
      since = st.count;
      for (const e of st.history) if (!(e.t < t0)) hear(e);
      idle = !st.busy && !st.waiting && io.now() - changed >= 4;
      if (idle && asked && io.now() - asked > 120) { asked = null; f.unanswered++; }       // the rules clerk's, or left alone
      if (st.ready?.session) session = true;
      if (cur.part === "start") {
        try { agreed = !!io.files().agreement; } catch { /* the DM is writing it: the next round reads it */ }
        begun = agreed && !!session && !st.ready?.open;
      }
    }
    const rec = await io.recorder().catch(() => null);
    if (rec) {
      f.events.push(...rec.events);
      if (rec.fight) { over = null; f.fight = "on"; } else if (f.fight === "on") { over ??= io.now(); if (io.now() - over >= 30) f.fight = "over"; }
    }
    for (const h of hands) if (!h.busy) await player(h);
    const why = io.stopAsked() ? "asked to stop" : stopNow({ turns, mute, minutes: minutes(t0), silent: asked ? minutes(asked) : 0, errors, strangers: rec?.strangers ?? [], windows: hands.filter((h) => h.lost < 5).length })
      ?? (!f.history.length && minutes(t0) >= 4 ? "the first line never reached the DM" : null);
    if (why) { f.stopped = why; return; }
    if (idle) {
      const rows = cur.part === "close" ? (await io.awards().catch(() => null))?.rows?.length ?? 0 : 0;
      const files = cur.part === "records" ? io.files() : {};
      const n = next({ ...cur, minutes: minutes(cur.t), quiet: minutes(changed), idle, agreed, begun, tests: f.rolls, fight: f.fight, rows, told: f.xp.told, recap: files.previously > 0, log: files.log });
      if (n.note) f.notes.push(n.note);
      if (n.nudge) { cur.nudged.push(n.nudge); cur.since = 0; }
      if (n.to && n.note) f.missed.push(cur.part);
      if (n.ready) await io.readyCheck();
      if (n.act) await act(lead, n.act);
      if (n.to) await enter(n.to);
    }
  }

  try {
    await enter("start");
    while (cur && !f.stopped) { await round(); await io.sleep(2.5); }
  } catch (e) { f.stopped = "the rehearsal's own code broke"; f.errors.push(e.stack); }    // what was seen so far is still told
  if (f.stopped) say(`stopped: ${f.stopped}`);
  if (cur) f.parts.push({ part: cur.part, turns: cur.turns, minutes: minutes(cur.t) });
  for (let i = 0; i < 40 && hands.some((h) => h.busy); i++) await io.sleep(1);
  f.minutes = minutes(t0);
  return f;
}

// ---------- in the pages (each is written out into a window) ----------
// Who sits at the table: the players' logins that play a campaign PC, the scene to begin on, a human Gamemaster's name.
async function seats() {
  const P = await import("/modules/malus-narrator/party.js"), flag = (d, k) => d?.getFlag?.("world", k);
  const users = game.users.filter((u) => !u.isGM && !flag(u, "practice"));
  const cast = users.map((u) => ({ id: u.id, login: u.name, pc: P.pcOf(u)?.name, actor: P.pcOf(u)?.id }))
    .filter((c, i, all) => c.pc && all.findIndex((x) => x.actor === c.actor) === i);
  const story = (s) => s && !flag(s, "tutorial") && !flag(s, "sandboxFixed"), pcs = new Set(cast.map((c) => c.actor));
  const scenes = game.scenes.filter(story), at = game.scenes.active;
  const scene = story(at) ? at : scenes.find((s) => s.tokens.some((t) => pcs.has(t.actorId))) ?? scenes.find((s) => s.navigation) ?? scenes[0];
  return { world: game.world.id, title: game.world.title, cast, scene: scene?.id ?? null, sandbox: !story(at),
    in: users.filter((u) => u.active).map((u) => u.name), gm: game.users.find((u) => u.isGM && u.name !== "Claude")?.name ?? null,
    gmId: game.users.find((u) => u.isGM && u.name !== "Claude")?.id ?? null };
}
async function begin(id) {
  const s = game.scenes.get(id);
  if (!s.active) await s.activate();
  if (game.paused) await game.togglePause(false, { broadcast: true });
  return MalusPractice.record.start();
}
function record(ours) {
  const r = MalusPractice.record.take(false);
  return { events: r.events, fight: r.fight, strangers: game.users.filter((u) => u.active && !u.isGM && !ours.includes(u.name)).map((u) => u.name) };
}
const xpOf = (ids) => Object.fromEntries(ids.map((id) => game.actors.get(id)).map((a) => [a.name, Number(a.system.details.experience.total)]));
async function hands() {
  const P = (await import("/modules/malus-narrator/practice.js"))._test;
  if (!globalThis.__rehearsal) { globalThis.__rehearsal = P; Hooks.on("createChatMessage", P.keepSeen); }
  return typeof P.act === "function" && typeof P.take === "function";
}
// what this window shows, by the marks practice.js goes by
function look() {
  const words = (els) => [...new Set([...els].filter((b) => !b.disabled).map((b) => b.textContent.trim()).filter(Boolean))];
  const chat = [...document.querySelectorAll("#chat .chat-message, .chat-log .chat-message")].slice(-10);
  return { seen: globalThis.__rehearsal.take(), buttons: words(document.querySelectorAll(".mdm-chat-preset button, .mdm-preset:not([hidden]) button")),
    cards: words(chat.flatMap((m) => [...m.querySelectorAll("button")]).filter((b) => !b.closest(".mdm-chat-preset, .mdm-preset"))),
    popups: words([...document.querySelectorAll(".dialog button, #malus-pick button")].filter((b) => b.offsetParent !== null)),
    turn: document.querySelector("#malus-combat:not([hidden]) .mc-now")?.textContent.trim() ?? "", mine: !!document.querySelector("#malus-combat.mc-mine:not([hidden])"),
    ready: !!document.querySelector("#malus-ready:not([hidden]) .mr-ready:not(.mr-on)"), quiz: globalThis.MalusTastes?.view?.()?.kind === "quiz" };
}
async function form(fill) {
  if (!fill) { await MalusTastes.act("notnow"); return "Not now"; }
  MalusTastes.fill("Exploring new places, and talking my way out of trouble.", null);
  await MalusTastes.act("save");
  return "filled in and saved";
}

// ---------- the players' heads ----------
export function heads(python = PYTHON, args = []) {
  const child = spawn(python, [path.join(HERE, "heads.py"), ...args], { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
  const waits = new Map();
  let n = 0, err = "";
  child.stderr.on("data", (d) => { err = (err + d).slice(-2000); });
  createInterface({ input: child.stdout }).on("line", (l) => { let m; try { m = JSON.parse(l); } catch { return; } waits.get(m.id)?.(m); waits.delete(m.id); });
  const end = () => { for (const w of waits.values()) w({ ok: false, why: `heads.py ended: ${err.slice(-300)}` }); waits.clear(); };
  child.on("exit", end); child.on("error", (e) => { err = e.message; end(); });
  child.stdin.on("error", () => {});               // it died with a question on its way: `end` answers that one
  return {
    ask: (op, body = {}, ms = 90000) => new Promise((resolve, reject) => {
      const id = ++n, t = setTimeout(() => { waits.delete(id); reject(new Error(`${op}: no answer in ${ms / 1000} s`)); }, ms);
      waits.set(id, (m) => { clearTimeout(t); if (m.ok) resolve(m); else reject(new Error(`${op}: ${m.why}`)); });
      child.stdin.write(`${JSON.stringify({ id, op, ...body })}\n`, (e) => { if (e) waits.get(id)?.({ ok: false, why: e.message }); });
    }),
    close: () => child.stdin.end(),
  };
}

// ---------- the PC's table ----------
const jsonLines = (file, t0) => { try { return readFileSync(file, "utf8").split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((x) => x && x.t >= t0); } catch { return []; } };
const section = (text, head) => text.split(/^## /m).find((p) => p.startsWith(head)) ?? "";
const lf = (file) => readFileSync(file, "utf8").replace(/\r\n/g, "\n");

// What the DM wrote for the campaign, against the log as it was: { log, agreement, previously (words, 0 without a recap) }
export function written(kit, before) {
  const log = lf(path.join(kit, "campaign-log.md")), dir = path.join(kit, "handouts");
  const recaps = readdirSync(dir).filter((n) => /^recap-.*\.json$/.test(n)).map((n) => { try { return JSON.parse(lf(path.join(dir, n)).replace(/^\uFEFF/, "")); } catch { return null; } });
  const words = recaps.map((r) => (String(r?.previously ?? "").match(/[^\W_][\w'’-]*/gu) ?? []).length);
  return { log: section(log, "Session log").length > section(before, "Session log").length + 80, agreement: !/_Not set yet/.test(section(log, "Table agreement")), previously: Math.max(0, ...words) };
}

// The files of a folder with their times, to see what one half hour or another did to it.
function listing(dir) {
  return new Map(readdirSync(dir, { recursive: true, withFileTypes: true }).filter((d) => d.isFile()).map((d) => path.join(d.parentPath ?? d.path, d.name))
    .map((p) => { const s = statSync(p); return [path.relative(dir, p), `${s.size} ${s.mtimeMs}`]; }));
}
const differ = (a, b) => [...new Set([...a.keys(), ...b.keys()])].filter((k) => a.get(k) !== b.get(k));
// Approve waits for every row to reach its sheet, longer than lib.mjs's post allows.
const approve = async (rev, user, user_id) => (await fetch(`${BRIDGE}/awards`, { method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ mode: MODE, op: "approve", rev, rows: [], user, user_id }), signal: AbortSignal.timeout(90000) })).json();

// Opens the table and plays. lookOnly: only sees that everything a night needs is there (no line goes to the DM).
// -> the facts for grade.mjs, with `text`, the transcript, which holds the story.
export async function play({ say, lookOnly = false, stopAsked = () => false }) {
  let F = null;
  const claude = async (fn, arg = null, ms = 20000) => {
    if (!F?.ev) F = await foundry();
    if (!F.ev) throw new Error(F.why);
    try { return await F.ev(`(${fn.toString()})(${JSON.stringify(arg)})`, ms); } catch (e) { F = null; throw e; }
  };
  let table = false;                               // the hidden login just came in: it is the table some seconds later (table.js)
  for (let i = 0; i < 45 && !table; i++) { table = await claude(() => !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in).catch(() => false); if (!table) await sleep(2000); }
  if (!table) throw new Error("the hidden Claude login did not become the table");
  const s = await claude(seats);
  if (s.world !== "malus" || !s.title.endsWith(TITLE_MARK)) throw new Error("the table is not the rehearsal's copy of the world: nothing is played");
  if (s.in.length) throw new Error(`someone is in the game: ${s.in.join(", ")}`);
  if (!s.scene || s.cast.length < 2 || !s.gm) throw new Error(`the campaign has ${s.cast.length} played characters, ${s.scene ? "a" : "no"} scene, ${s.gm ? "a" : "no"} Gamemaster`);
  say(`${s.cast.length} players: ${s.cast.map((c) => c.login).join(", ")}`);
  const mind = heads(), t0 = Date.now() / 1000 - 1, before = lf(path.join(KIT, "campaign-log.md")), sandbox = listing(path.join(KIT, "sandbox")), cast = [];
  try {
    for (const [i, c] of s.cast.entries()) {
      const w = playerWindow({ port: FIRST_PORT + i });
      try { await w.open(c.login); if (!(await w.run(hands))) throw new Error("no hands"); cast.push({ ...c, w }); } catch (e) { say(`${c.login} could not come in: ${e.message}`); await w.close(); }
    }
    if (cast.length < 2) throw new Error("fewer than two players could come in");
    await claude(begin, s.scene);
    await sleep(8000);
    await mind.ask("cast", { cast: cast.map((c) => ({ login: c.login, pc: c.pc })) });
    const ours = cast.map((c) => c.login), ids = s.cast.map((c) => c.actor);
    const io = {
      now: () => Date.now() / 1000, sleep: (n) => sleep(n * 1000), random: Math.random,
      state: (since) => state(MODE, since), recorder: () => claude(record, ours), sheets: () => claude(xpOf, ids),
      look: (h) => h.w.run(look, null, 10000), act: (h, a) => h.w.run((x) => globalThis.__rehearsal.act(x), a, 40000), quiz: (h, fill) => h.w.run(form, fill, 20000).catch((e) => `failed: ${e.message}`),
      turn: (h, news) => mind.ask("turn", { login: h.login, ...news }), did: (h, action, result) => mind.ask("did", { login: h.login, action, result }).catch(() => null), goals: (goals) => mind.ask("goals", { goals }),
      readyCheck: () => post("/ready", { op: "start", mode: MODE, reason: "the session starts", by: s.gm }),
      awards: () => get(`/awards?mode=${MODE}`), approve: (v) => approve(v.rev, s.gm, s.gmId),
      files: () => written(KIT, before), stopAsked,
    };
    if (lookOnly) {
      const seen = await Promise.all(cast.map((h) => io.look(h))), st = await io.state(0), said = await io.turn(cast[0], { seen: ["The GM: is anyone there?"] });
      const [aw, rec, xp] = [await io.awards(), await io.recorder(), await io.sheets()];
      return { players: cast.length, of: s.cast.length, looks: seen.filter(Boolean).length, mode: st.mode, gate: aw.gate, head: /^no answer/.test(said.why) ? "none" : Object.keys(said.action)[0], recorder: Array.isArray(rec.events), sheets: Object.keys(xp).length };
    }
    const f = await evening(io, cast, say), logs = path.join(PANEL, "logs");
    // the award itself is no hand on a player's sheet (practice_checks.py knows it only from a night's own card)
    const award = (e) => e.kind === "sheet" && f.xp.from && e.t >= f.xp.from - 1 && e.t <= f.xp.to + 1;
    const rec = { transcript: f.history, actions: f.actions, events: f.events.filter((e) => !award(e)), seen: f.seen, logins: Object.fromEntries(cast.map((c) => [c.login, c.pc])) };
    f.usage = usageLines(t0);
    const got = await mind.ask("checks", { rec: { ...rec, usage: f.usage } }).catch((e) => { f.errors.push(e.message); return { findings: [{ check: "the checks did not run", weight: "break" }], text: "" }; });
    const rz = jsonLines(path.join(logs, "rule-zero.log"), t0).filter((x) => x.mode === MODE && x.what !== "blow lines");
    return { ...f, findings: got.findings, text: got.text, dollars: got.dollars ?? null, t0, records: { ...io.files(), changed: [], added: [], sandbox: differ(sandbox, listing(path.join(KIT, "sandbox"))) },
      ruleZero: { read: rz.filter((x) => x.did === "read" || x.did === "cut").length, cut: rz.filter((x) => x.did === "cut").length },
      doFails: jsonLines(path.join(logs, "do.log"), t0).filter((x) => x.mode === MODE && x.line && /^failed/i.test(String(x.result))).length };
  } finally {
    for (const c of cast) await c.w.close().catch(() => {});
    mind.close();
  }
}

// The evening kept beside the played files: for whoever fixes what it found, never for a player.
export function keepStory(dir, f) {
  writeFileSync(path.join(dir, "STORY - transcript.txt"), f.text ?? "");
  writeFileSync(path.join(dir, "STORY - facts.json"), JSON.stringify({ ...f, text: undefined }, null, 1));
  return existsSync(path.join(dir, "STORY - facts.json"));
}
