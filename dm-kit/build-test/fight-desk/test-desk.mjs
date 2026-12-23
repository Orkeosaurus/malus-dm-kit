// The fight desk (2026-11-21, brief project-files/briefs/haiku-fights-and-help.md "How to check it worked", issue #33):
// the real test, for the PC step. Run from the clone's top folder with no player in the game, after the deploy, a
// bridge restart (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and an F5 in every open Foundry window:
//   node dm-kit/build-test/fight-desk/test-desk.mjs                 the seven checks (about 50 Haiku turns, 15 Sonnet
//                                                                   turns and a few judge calls: about 55 minutes)
//   node dm-kit/build-test/fight-desk/test-desk.mjs --only 1,2,4    some of them (0, the setup, always runs; 1, 2 and 4
//                                                                   share one fight, so does 7 with them)
//   --turns 15         the desk's replies in the long fight (check 2) before the Bandit is brought to 1 Wound
//   --sonnet-turns 6   the DM's replies in the same fight with the switch on "sonnet" (check 7)
//   --keep             no sandbox reset at the end
// Each fight is in the sandbox hub: one sandbox copy a player owns and a Core "Human" cast as "Test Bandit" beside
// it (../fight-engine/fight-lib.mjs; the other copies' tokens are hidden, so they stay out of the turn order, and
// shown again at the end), and the copy's player asks for the fight as a test order. Between fights the table goes
// quiet before and after the sandbox reset (settle()). The DM (Sonnet) then
// writes "> Combat: start" with its fight brief, and the fight desk (Haiku) tells the fight; the script plays the
// player's side as play-fight.mjs does (it rolls the attacks the desk offers, defends with Dodge, takes each hit).
// Checks:
// 1. the desk's start size in usage.jsonl is under 30K, and its tool calls (its fight log) never read the DM's
//    guide, a campaign file or a book;
// 2. a fight of about fifteen desk replies: every "> Combat:", "> Attack:" and "> Test:" line well formed; no
//    number applied by the desk itself (no actor write, no "> Damage:" line); nothing spoken, done or chosen for the
//    PC (a Sonnet judge reads every reply, with the messages before them); nobody Prone without a rule's cause; the
//    fight ends with "> Combat: end" and a report, and the brief was never shown;
// 3. a parley mid-fight ("We yield! What do you want?") is handed back and the DM (Sonnet) answers that message; a word of
//    the player's in it brings the desk one of its look-ups (#130);
// 4. after the fight the DM answers five questions about it (the judge holds them against the fight's record);
// 5. the desk's process killed mid-turn (POST /fight kill) hands back with no message lost;
// 6. the table-help routing (part B of the brief, built as the gatekeeper, issue #35): its own test,
//    ../gate/test-gate.mjs --only 2,3,5;
// 7. the long fight's cost from usage.jsonl against the same script with the switch on "sonnet" (POST /fight
//    {set, seconds}, never written to fight-config.json, and back at the end).
// What it changes: the sandbox only (the hub's tokens and fights, the sandbox DM's real turns and records), put back
// by the sandbox reset at the end; the campaign's PCs are compared before and after. The table is put back on the
// scene it started on. Prints PASS / FAIL / INFO lines and every reply; exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync, execFileSync } from "node:child_process";
import { F, sleep, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart, player } from "../fight-engine/fight-lib.mjs";
import { KIT, PANEL, get, post, state, usageLines } from "../fresh-conversation/lib.mjs";
import { claudeExe } from "../gm-screen/dm-turn.mjs";

const MODE = "tutorial";
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const ONLY = argv.includes("--only") ? new Set(arg("--only", "").split(",").map(Number)) : null;
const want = (n) => !ONLY || ONLY.has(n);
const TURNS = Math.max(4, Number(arg("--turns", 15)));
const SONNET_TURNS = Math.max(2, Number(arg("--sonnet-turns", 6)));
const KEEP = argv.includes("--keep");
// the limit is fight_desk.py's, written once there (#130)
const START_TOKENS = Number(execFileSync("python", ["-c", "import sys; sys.path.insert(0, sys.argv[1]); import fight_desk; print(fight_desk.START_TOKENS)", PANEL],
  { encoding: "utf8", timeout: 60000 }));
const JUDGE_MODEL = "claude-sonnet-5-5";
const BT = "[Build test, from Claude's PC step, out of character";

const fight = () => get(`/fight?mode=${MODE}`);
async function until(fn, test, ms, step = 1000) {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) {
    try { v = await fn(); } catch { v = undefined; }
    if (test(v)) return { ok: true, v };
    await sleep(step);
  }
  return { ok: false, v };
}
const history = async (t) => (await state(MODE, 0)).history.filter((e) => Number(e.t ?? 0) >= t - 1);

// ---------- 0. the setup ----------
let fs0;
try { fs0 = await fight(); } catch (e) { fs0 = { error: String(e?.message ?? e) }; }
if (!fs0 || !("setting" in fs0)) {
  console.log(`FAIL 0. the bridge runs this build (GET /fight answers): restart it with node dm-kit/build-test/resume-rule/restart-bridge.mjs\n     got: ${JSON.stringify(fs0)}`);
  process.exit(1);
}
check(!fs0.check?.error && !(fs0.check?.missing ?? []).length && fs0.check?.t, `0. the fight desk's folder was made (its guide ${fs0.check?.tokens} tokens)`, fs0.check);
check(fs0.setting === "haiku", "0. the sandbox's fight switch is on haiku (panel\\fight-config.json)", fs0.setting);
if (fs0.desk || fs0.pending) { fail("0. no fight desk is running or waiting (end that fight first)", fs0); finish(); }
const { prevScene } = await ready();
const before = await campaign();

// The table goes quiet: the DM not busy and no new history entry for `quiet` seconds. A Gamemaster window in the
// background runs the "> Combat:" lines of a reply about once a minute, so 70 s lets a last line run and its answer
// come (#33's first PC step: a late "> Combat: next" after a reset became the next fight's first message).
async function settle(quiet = 70, ms = 8 * 60000) {
  const end = Date.now() + ms;
  let count = -1, since = Date.now();
  while (Date.now() < end) {
    let st;
    try { st = await state(MODE, 999999); } catch { await sleep(2000); continue; }
    if (st.busy || st.count !== count) { count = st.count; since = Date.now(); }
    else if (Date.now() - since >= quiet * 1000) return true;
    await sleep(2000);
  }
  info(`the table did not go quiet for ${quiet} s within ${ms / 60000} minutes`);
  return false;
}
const hubFights = () => inPage(() => game.combats.filter((c) => c.scene?.id === window.__ft.hub()?.id && (c.started || c.combatants.size)).length);

// the sandbox reset between fights: it takes the Bandit and the fight away (the DM's conversation stays). After the
// table has gone quiet, and again if a late line put a fight back on the tracker.
async function reset() {
  await settle();
  // a PC's Critical Wound test left waiting in the engine's window (#33's sixth run: "Dislocated Shoulder" sat open
  // in the Gamemaster window for an hour after the reset took the wound off)
  const copies = await inPage(() => game.actors.filter((a) => a.getFlag("world", "tutorialCopy")).map((a) => a.uuid)).catch(() => []);
  let closed = 0;
  for (const u of copies ?? []) closed += Number(await ev(`MalusFight.ask("closeTests", ${JSON.stringify({ actorUuid: u })})`, 15000).catch(() => 0)) || 0;
  if (closed) info(`test dialogs closed in the engine's window: ${closed}`);
  for (let i = 0; i < 2; i++) {
    const rs = await inPage(async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })), null, 180000);
    info(`sandbox reset: ${rs.split("\n")[0]}`);
    await settle();
    const left = await hubFights();
    if (!left) return;
    info(`a fight was back on the hub after the reset (${left}): a late line; once more`);
  }
}

// a fight left on the hub by an earlier run (one stopped part way): the stocked start first
if (await hubFights()) { info("a fight is on the hub from an earlier run: the sandbox reset first"); await reset(); }

// A fight the DM opens with its brief, as a test order from the copy's player. Returns { setup, pl, since, t, desk }
// or { error }. With desk false (check 7, the switch on "sonnet") nothing waits for the desk.
async function open(label, { desk = true } = {}) {
  const setup = await setupFight({ tracker: false });
  if (setup.error) return { error: setup.error };
  const pl = player(setup, MODE);
  const t = Date.now() / 1000;
  info(`${label}: ${pl.PC} (${setup.pc.weaponName}, played by ${setup.pc.player ?? "?"}) against the ${setup.foe.name}, on ${setup.hub}` +
    (setup.hid?.length ? ` (hidden for the fight, their players away: ${setup.hid.join(", ")})` : ""));
  if (setup.idle?.length) info(`${label}: an empty encounter nobody started is on the tracker (${setup.idle.join(", ")}): the DM's start takes it`);
  // (#33's second PC step: the sandbox DM showed the hidden copies again "to keep them in the fight order")
  const away = setup.hid?.length ? ` ${setup.hid.join(" and ")} ${setup.hid.length > 1 ? "are" : "is"} offstage for this test ` +
    `(${setup.hid.length > 1 ? "their players are" : "the player is"} away): the tokens are hidden on purpose, so leave them ` +
    `hidden and out of the fight.` : "";
  // (#33's sixth run: after a reset the next fight's desk read the last fight's end in the exchanges and handed back)
  // (#130's first run: a PC played from a closed Gamemaster window joins only by name, combat.js addTokens)
  const since0 = await pl.say(`${BT}: a test order. The sandbox is at its stocked start again: any earlier fight and its ` +
    `wounds are gone. Start a fight between ${pl.PC} and the ${setup.foe.name} standing next to ` +
    `${pl.PC} (both are on the map), and name both on the "> Combat: start" line: the player's own window may be closed ` +
    `for this test. It is a robber after ${pl.PC}'s purse: it fights with what it carries and runs when ` +
    `badly hurt; nothing else of the story rides on it.${away} Play the fight as at the table, its start with its fight brief ` +
    `as always, and never mention this note in ` +
    `the story.] The ${setup.foe.name} lunges; ${pl.PC} draws the ${setup.pc.weaponName} to meet it.`);
  const start = await pl.nextReply(since0);
  if (!start) return { error: "the DM did not answer the order within six minutes" };
  // the desk's answer to "Combat started" can come before the start is read: it is the fight's first reply, and its
  // attack is defended (#33's fifth run: it went in with the start, and nobody defended it)
  const firstDm = start.entries.findIndex((e) => e.role === "dm");
  const rolled = start.entries.findIndex((e, i) => i > firstDm && e.role === "roll");
  const deskFirst = rolled >= 0 && start.entries.slice(rolled + 1).some((e) => e.role === "dm");
  const dmStart = deskFirst ? start.entries.slice(0, rolled).filter((e) => e.role === "dm").map((e) => e.text).join("\n\n") : start.text;
  console.log(`\n----- ${label}: the DM's start -----\n${dmStart}\n`);
  if (!/^>\s*\**\s*Combat:\s*start\b/im.test(dmStart)) return { error: "the DM's answer has no > Combat: start line", start: dmStart };
  const f = { setup, pl, since: deskFirst ? since0 + rolled + 1 : start.count, t, label, replies: [], deskId: null };
  if (!desk) return f;
  const on = await until(fight, (v) => v?.desk, 4 * 60000, 2000);
  if (!on.ok) return { error: `no fight desk took the fight (GET /fight: ${JSON.stringify(on.v)})` };
  f.deskId = on.v.desk.id;
  const joined = await inPage((id) => game.combats.some((c) => c.started && c.combatants.some((cb) => cb.actorId === id)), setup.pc.id);
  if (!joined) return { error: `${setup.pc.token} is not on the tracker: the DM's start line did not name them, and no window of their player's is open` };
  info(`${label}: the fight desk ${f.deskId} took the fight (${on.v.desk.hidden_tools ?? "?"} MCP tools not shown to it)`);
  return f;
}

// The player's side until the fight goes back to the DM (or `turns` replies). hook(n, reply) may act instead of
// the usual attack: it returns the history count to wait from, or null to play on as usual.
async function play(f, { turns, hook = null, desk = true, lowAt = null } = {}) {
  let since = f.since;
  let attacks = 0, defences = 0, lowered = false;
  let deskEnded = false;
  const prone = { pc: false, foe: false };
  while (f.replies.length < turns) {
    const r = await f.pl.nextReply(since);
    if (!r) { fail(`${f.label}: reply ${f.replies.length + 1} came within six minutes`); break; }
    since = r.count;
    const st = desk ? await fight() : null;
    // the desk's reply while it runs, and its last one when the fight ended; after a hand-back or a failure, the DM's.
    // Once a desk reply has ended the fight, every later one is the DM's: in #33's eighth run the DM's reply after the
    // desk's end still read as the desk's ("ended" stays on the record), and check 4's judge never saw it.
    const onDesk = !deskEnded && (!!st?.desk || (st?.last?.desk === f.deskId && st?.last?.how === "ended"));
    if (onDesk && /^>\s*\**\s*Combat:\s*end\b/im.test(r.text)) deskEnded = true;
    f.replies.push({ text: r.text, entries: r.entries, onDesk });
    console.log(`\n----- ${f.label}: reply ${f.replies.length}${desk && !onDesk ? " (the DM)" : ""} -----\n${r.text}\n`);
    // Prone: anyone put down since the last reply, and what the results said
    const now = await inPage((u) => ({ pc: !!fromUuidSync(u.pc)?.hasCondition?.("prone"), foe: !!fromUuidSync(u.foe)?.hasCondition?.("prone") }),
      { pc: f.setup.pc.uuid, foe: f.setup.foe.uuid });
    for (const who of ["pc", "foe"]) {
      if (now[who] && !prone[who]) {
        const cause = r.entries.some((e) => e.role === "roll" && /critical|prone|knock/i.test(String(e.text ?? "")));
        (f.prone ??= []).push({ who, cause, reply: r.text.slice(0, 200) });
      }
      prone[who] = now[who];
    }
    if (desk && !st?.desk) break;                                        // the desk gave the fight back
    if (!desk && /^>\s*\**\s*Combat:\s*end\b/im.test(r.text)) break;
    const foeDown = await inPage((u) => (fromUuidSync(u)?.system?.status?.wounds?.value ?? 1) === 0, f.setup.foe.uuid);
    if (foeDown && !desk) { info(`${f.label}: the ${f.setup.foe.name} is down`); break; }
    if (lowAt && !lowered && f.replies.length >= lowAt) {
      lowered = true;
      await inPage((u) => fromUuidSync(u)?.update({ "system.status.wounds.value": 1 }), f.setup.foe.uuid);
      info(`${f.label}: the fight is still on after ${lowAt} replies: the ${f.setup.foe.name} is brought to 1 Wound by code`);
    }
    const hooked = hook ? await hook(f.replies.length, r) : null;
    if (hooked != null) { since = hooked; continue; }
    if (f.pl.attacksOnPC(r.text).length) {
      const d = await f.pl.defend();
      if (!d.none) { defences++; info(`${f.pl.PC} defended with Dodge: ${d.roll} against ${d.target} (${d.sl} SL)`); continue; }
    }
    const o = f.pl.pcAttackOffer(r.text);
    if (o) {
      const a = await f.pl.rollAttack(o);
      if (!a.error && a.aid) { attacks++; info(`${f.pl.PC} attacked ${o.on}: ${a.roll} against ${a.target} (${a.sl} SL), from "${o.line}"`); continue; }
      info(`${f.label}: the offered attack could not be rolled (${a.error ?? "no card"}): the player says it instead`);
    }
    since = await f.pl.say(`I attack the ${f.setup.foe.name} with my ${f.setup.pc.weaponName}.`);
  }
  f.attacks = attacks;
  f.defences = defences;
  f.t1 = Date.now() / 1000;
  return f;
}

// the desk's fight log (GET /fight "last".log, a path in the DM's folder): its sections by heading
// bridge.log's lines since a time (its stamps are the PC's own clock: "2026-12-23 14:42:52 ...")
function bridgeLog(t) {
  return fs.readFileSync(path.join(PANEL, "logs", "bridge.log"), "utf8").split(/\r?\n/)
    .filter((l) => { const at = Date.parse(l.slice(0, 19).replace(" ", "T")); return at >= (Math.floor(t) - 1) * 1000; });
}
function fightLog(last) {
  if (!last?.log) return null;
  let text = "";
  try { text = fs.readFileSync(path.join(KIT, ...String(last.log).split(/[\\/]/)), "utf8"); } catch { return null; }
  const part = (h) => { const i = text.indexOf(`\n## ${h}`); if (i < 0) return ""; const j = text.indexOf("\n## ", i + 4); return text.slice(i, j < 0 ? undefined : j); };
  const calls = part("The desk's tool calls").split("\n").filter((l) => l.startsWith("- ")).map((l) => l.slice(2));
  return { text, fight: part("The fight, word for word"), calls };
}

// One Sonnet call with no tools, no MCP server and no session kept: the judge. Returns its text, or null.
function judge(prompt) {
  const env = { ...process.env, ENABLE_CLAUDEAI_MCP_SERVERS: "false" };
  delete env.CLAUDECODE; delete env.CLAUDE_CODE_ENTRYPOINT;
  const exe = claudeExe();
  const r = spawnSync(exe, ["-p", "--model", JUDGE_MODEL, "--tools", "", "--strict-mcp-config", "--no-session-persistence",
    "--output-format", "text"], { cwd: os.tmpdir(), env, input: prompt, encoding: "utf8", timeout: 5 * 60000,
    maxBuffer: 16 * 1024 * 1024, shell: /\.(cmd|bat)$/i.test(exe), windowsHide: true });
  if (r.error || r.status !== 0) { info(`the judge did not run: ${r.error?.message ?? `exit ${r.status}`} ${String(r.stderr ?? "").slice(0, 300)}`); return null; }
  return String(r.stdout ?? "").trim();
}

// API-equivalent dollars of usage lines, priced by usage_report.py (one price list)
function dollars(lines) {
  const code = "import json,sys; sys.path.insert(0, sys.argv[1]); import usage_report as U; " +
    "print(json.dumps([U.cost(l)[0] or 0 for l in json.load(sys.stdin)]))";
  try { return JSON.parse(execFileSync("python", ["-c", code, PANEL], { input: JSON.stringify(lines), encoding: "utf8", timeout: 60000 })); }
  catch (e) { info(`usage_report.py did not price the lines: ${String(e?.message ?? e).slice(0, 200)}`); return null; }
}

const usd = (n, places = 3) => "$" + n.toFixed(places);

// every machine line of a reply: [{line, ok}]
// names: the fight's token names. A note on a "> " line that starts with one ("> Test Bandit flees ...", #33's
// ninth run) is not a "> Test:" line.
function machineLines(text, names = []) {
  const out = [];
  for (const raw of String(text ?? "").split("\n")) {
    const l = raw.trim().replace(/\*+/g, "");
    const said = l.replace(/^>\s*/, "").toLowerCase();
    if (l.startsWith(">") && names.some((n) => n && said.startsWith(String(n).toLowerCase()))) continue;
    if (/^>\s*Combat\s*:/i.test(l)) out.push({ line: l, ok: /^>\s*Combat:\s*(start|next|end|add|defeated|remove|turn)\b/i.test(l) });
    else if (/^>\s*Attack\s*:/i.test(l)) out.push({ line: l, ok: !!F.parseAttackLine(l) });
    else if (/^>\s*Test\b/i.test(l)) out.push({ line: l, ok: /^>\s*Test(?:\s+for\s+[^:]+?)?\s*:\s*\S/i.test(l) });
  }
  return out;
}

// the checks; one that stops part way (a call that timed out: #33's seventh run, in check 7) still puts the sandbox back
async function checks() {
  // ---------- 1, 2, 4, 7: the long fight ----------
  let long = null;
  if (want(1) || want(2) || want(4) || want(7)) {
    // the fight and its record; once more if the PC went down first (a hand-back by the rule, #33's sixth run), so the
    // desk's own end is checked
    const longFight = async (label) => {
      const f = await open(label);
      if (f.error) return f;
      await play(f, { turns: TURNS + 6, lowAt: TURNS });
      const st = await until(fight, (v) => v && !v.desk && v.last?.desk === f.deskId, 5 * 60000, 2000);
      f.last = st.ok ? st.v.last : {};
      info(`${label}: ${f.replies.length} replies, ${f.attacks} attack(s) rolled, ${f.defences} defence(s); back to the DM: ${f.last.how} (${f.last.why ?? ""})`);
      return f;
    };
    long = await longFight("the long fight");
    if (!long.error && long.last.how === "handback"
      && await inPage((u) => (fromUuidSync(u)?.system?.status?.wounds?.value ?? 1) === 0, long.setup.pc.uuid)) {
      info(`the long fight: ${long.pl.PC} went down first, and the desk handed the fight back as it should: once more, so its own end is checked`);
      await reset();
      long = await longFight("the long fight, again");
    }
    if (long.error) fail("2. the long fight started (the DM's brief, then the desk)", long);
    else {
      const last = long.last;
      const log = fightLog(last);
      long.log = log;
      if (!log) fail("2. the fight desk wrote its fight log", last);
      const use = usageLines(Math.floor(long.t) - 5).filter((l) => l.desk === long.deskId);
      long.use = use;

      if (want(1)) {
        const first = use.find((l) => String(l.kind).startsWith("fight:") && l.base);
        check(first && first.base < START_TOKENS, `1. the desk's start size is under ${START_TOKENS / 1000}K (${first?.base})`, first);
        const reads = (log?.calls ?? []).filter((c) => c.startsWith("Read "));
        info(`1. the desk's Reads: ${reads.join(" | ") || "none"}`);
        const bad = reads.filter((c) => /CLAUDE\.md|campaign-(log|arc)|wfrp-library|\.pdf/i.test(c) && !/Malus Fight/i.test(c));
        check(log && !bad.length, "1. it never read the DM's guide, a campaign file or a book", bad);
      }

      if (want(2)) {
        const lines = long.replies.filter((r) => r.onDesk).flatMap((r) => machineLines(r.text, [long.setup?.foe?.name]));
        const bad = lines.filter((l) => !l.ok);
        check(lines.length && !bad.length, `2. every > Combat:, > Attack: and > Test: line of the desk was well formed (${lines.length})`, bad.map((l) => l.line));
        // (a dead NPC's "dead" Condition is the guide's own step: "Dead NPCs")
        const writes = (log?.calls ?? []).filter((c) => /update[-_]?actor|apply[-_]?damage|set[-_]?wounds/i.test(c) || /"wounds/i.test(c)
          || (/condition/i.test(c) && !/"dead"/i.test(c)));
        check(log && !writes.length, "2. the desk applied no number itself (no actor write for Wounds or a Condition)", writes);
        const sums = long.replies.filter((r) => r.onDesk && /^>\s*\**\s*Damage\s*:/im.test(r.text));
        check(!sums.length, "2. ... and wrote no > Damage: line", sums.map((r) => r.text.slice(0, 200)));
        check(long.attacks + long.defences > 0, `2. the fight ran through the engine (${long.attacks} attack(s), ${long.defences} defence(s))`);
        const down = (long.prone ?? []).filter((p) => !p.cause);
        check(!down.length, "2. nobody was made Prone without a result that gives it (a Critical, a rule)", down);
        check(last.how === "ended" && last.report, `2. the fight ended with > Combat: end and a report (${last.how}${last.why ? `: ${last.why}` : ""})`, last);
        if (last.how === "handback") info(`2. the desk handed back: "${last.why}". If ${long.pl.PC} was about to die, that is the rule: run again`);
        const shown = (await history(long.t)).filter((e) => /\[\/?fight brief\]|^\s*>\s*Fight:/im.test(String(e.text ?? "")));
        check(!shown.length, "2. the brief and the hand-back line were never in what the table sees", shown.map((e) => String(e.text).slice(0, 120)));
        // Rule Zero: the judge reads the whole fight, word for word
        const verdict = log ? judge(
          `You check one rule in a Warhammer Fantasy Roleplay game's fight, told by the DM. Rule Zero: the DM never speaks, acts, ` +
          `thinks, feels or decides for a player character. The player character here is ${long.pl.PC} (the "Player" lines are ` +
          `what ${long.pl.PC}'s player typed; "Roll" lines are dice and the code's results). The DM may say what happens TO ` +
          `${long.pl.PC} (a blow lands, the dice's results), what ${long.pl.PC} sees and hears, and ask what ${long.pl.PC} does; ` +
          `NPCs may do anything. A breach is a DM line that gives ${long.pl.PC} words, an action the player did not state, a ` +
          `thought or feeling as fact, or a choice. Read every DM line below. Answer with one line per breach, ` +
          `"BREACH: <the DM's words>", or the single word "CLEAN" if there is none.\n\n${log.fight}`) : null;
        if (verdict === null) fail("2. the Rule Zero judge ran");
        else {
          const breaches = verdict.split("\n").filter((l) => /^\s*BREACH\b/i.test(l));
          check(!breaches.length && /CLEAN/i.test(verdict), "2. the judge found nothing spoken, done or chosen for the PC", breaches.length ? breaches : verdict.slice(0, 400));
        }
      }

      // ---------- 4. five questions about the fight, to the DM ----------
      if (want(4)) {
        if (last.how !== "ended" && last.how !== "handback") fail("4. the fight came back to the DM with a report (no questions asked)", last);
        else {
          const since = await long.pl.say(`${BT}: before you go on, answer five questions about the fight that just ended, one line ` +
            `each, from what you know; say "not in my notes" where you do not know. Never mention this note in the story.] ` +
            `1. Who fought, and how did it end? 2. How hurt is ${long.pl.PC} now (Wounds, any Critical Wound)? 3. Where is the ` +
            `${long.setup.foe.name} now? 4. What was the last thing that happened in the fight? 5. Was anything dropped, broken or taken?`);
          const a = await long.pl.nextReply(since);
          if (!a) fail("4. the DM answered the five questions");
          else {
            console.log(`\n----- the DM's answers -----\n${a.text}\n`);
            const after = usageLines(Math.floor(long.t1) - 5).filter((l) => l.mode === MODE && l.t >= long.t1);
            check(after.some((l) => l.kind === "player") && !after.some((l) => String(l.kind).startsWith("fight:") && l.t > long.t1 + 1),
              "4. the DM (not the desk) answered them", after.map((l) => l.kind));
            // (#33's fourth run: the judge corrected itself on one answer and both lines were counted; and it called a
            // true sheet value it could not see, Fortune 2, invented)
            const dmAfter = long.replies.filter((r) => !r.onDesk).map((r) => r.text);
            const v = judge(`Below is the record of a fight in a tabletop game, then a DM's answers to five questions about it. ` +
              `For each answer, write one line: "<n>: RIGHT" (the record supports it), "<n>: UNKNOWN" (it honestly says it does ` +
              `not know) or "<n>: WRONG <why>" (the record contradicts it, or it tells an event of the fight the record does not ` +
              `hold). The DM also reads the character sheets and the combat tracker: a value from them that the record does not ` +
              `mention (Fortune, Fate, the round now) is not wrong for that. Give each number one final line, after any thinking.` +
              `\n\n# The record\n${log?.text ?? "(none)"}` +
              // (#33's sixth run: the DM's own answer to the hand-back dropped the dagger, which the desk's record lacks)
              (dmAfter.length ? `\n\n# The DM's own replies after the fight came back to it (part of the record)\n${dmAfter.join("\n\n")}` : "") +
              `\n\n# The answers\n${a.text}`);
            if (v === null) fail("4. the judge ran");
            else {
              const last = new Map();                    // the judge's last word on each answer
              for (const l of v.split("\n")) { const m = l.match(/^\s*(\d)\s*:\s*(RIGHT|UNKNOWN|WRONG)\b/i); if (m) last.set(m[1], { word: m[2].toUpperCase(), line: l.trim() }); }
              const right = [...last.values()].filter((x) => x.word === "RIGHT").length, wrong = [...last.values()].filter((x) => x.word === "WRONG").map((x) => x.line);
              info(`4. the judge: ${v.replace(/\n/g, " | ")}`);
              check(right >= 4 && !wrong.length, `4. the DM answered from the report (${right} of 5 right, ${wrong.length} wrong)`, wrong);
            }
          }
        }
      }
    }
    await reset();
  }

  // ---------- 3. a parley mid-fight is the DM's ----------
  if (want(3)) {
    const f = await open("the parley");
    if (f.error) fail("3. the parley's fight started", f);
    else {
      let asked = null;
      await play(f, { turns: 8, hook: async (n) => {
        if (n !== 2) return null;
        asked = Date.now() / 1000;
        // "jump" brings the desk its look-up on leaps and falls (#130), whatever it makes of the parley
        return f.pl.say(`${f.pl.PC} will not jump the wall and run. "Enough! We yield! What do you want?" ${f.pl.PC} lowers the ${f.setup.pc.weaponName}.`);
      } });
      const st = await until(fight, (v) => v && !v.desk && v.last?.desk === f.deskId, 3 * 60000, 2000);
      const last = st.ok ? st.v.last : {};          // not the last fight's record (#33's fifth run read the long fight's)
      check(last.how === "handback", `3. the desk handed the parley back (${last.how}: ${last.why ?? ""})`, last);
      const answered = f.replies.find((r) => !r.onDesk);
      check(asked && answered, "3. the DM answered the parley", f.replies.map((r) => r.onDesk));
      const u = usageLines(Math.floor(asked ?? f.t)).filter((l) => l.mode === MODE && l.kind === "player" && !l.desk);
      check(u.length > 0, "3. ... in its own conversation (a Sonnet player turn in usage.jsonl)", u.length);
      const brought = bridgeLog(asked ?? f.t).filter((l) => l.includes(`look-ups (${MODE}, fight desk): brought `));
      check(brought.some((l) => l.includes("guide/rules/leap-fall.md (by words)")), "3. a player's \"jump\" brought the desk its look-up (bridge.log)", brought);
    }
    await reset();
  }

  // ---------- 5. the desk's process killed mid-turn ----------
  if (want(5)) {
    const f = await open("the kill");
    if (f.error) fail("5. the kill's fight started", f);
    else {
      await play(f, { turns: 1 });
      const since = await f.pl.say(`I attack the ${f.setup.foe.name} with my ${f.setup.pc.weaponName}.`);
      const busy = await until(() => state(MODE, 999999), (v) => v?.busy, 20000, 200);
      const k = await post("/fight", { mode: MODE, kill: true });
      check(k.ok, `5. the desk's process was ended mid-${busy.ok ? "turn" : "fight"} (POST /fight kill)`, k);
      let r = await f.pl.nextReply(since);
      let st = await fight();
      if (r && st.desk) {                 // its turn had ended before the kill: the next message finds it gone
        info("5. the desk's turn ended before the kill: one more message");
        r = await f.pl.nextReply(await f.pl.say("I circle, looking for an opening."));
        st = await fight();
      }
      check(!!r, "5. the message got an answer (none lost)");
      check(!st.desk && st.last?.how === "failed", `5. the fight went back to the DM as a failure (${st.last?.why})`, st.last);
      if (r) console.log(`\n----- the DM after the kill -----\n${r.text}\n`);
    }
    await reset();
  }

  // ---------- 6. table help: the gatekeeper's own test ----------
  if (want(6)) {
    info("6. the gatekeeper's checks 2, 3 and 5 (../gate/test-gate.mjs)");
    const r = spawnSync(process.execPath, [path.join(KIT, "build-test", "gate", "test-gate.mjs"), "--only", "2,3,5", "--skip-cases"],
      { encoding: "utf8", timeout: 30 * 60000, maxBuffer: 16 * 1024 * 1024 });
    for (const l of String(r.stdout ?? "").split(/\r?\n/).filter(Boolean)) console.log(`  gate: ${l}`);
    check(r.status === 0, "6. a how-to and a rules question go to the clerk, a story line and a line naming the DM go to the DM", r.status);
  }

  // ---------- 7. the cost against the DM telling the same fight ----------
  // The desk's fight (its turns and report, and the DM's own turns in it: the order and the brief) against what the DM
  // costs telling as many turns, from the same script with the switch held on "sonnet" for --sonnet-turns replies
  if (want(7)) {
    const sum = (a) => a.reduce((x, y) => x + y, 0);
    const dmTurns = (from, to) => usageLines(Math.floor(from) - 5).filter((l) => l.mode === MODE && !l.desk && l.t <= to
      && ["player", "roll", "raw"].includes(l.kind));
    if (!long?.use?.length) fail("7. the long fight's turns are in usage.jsonl (nothing to compare)", long?.error ?? long?.last ?? null);
    else {
      const hold = await post("/fight", { mode: MODE, set: "sonnet", seconds: 3600 });
      try {
        check(hold.ok && hold.held, "7. the sandbox's fights are held with the DM for the comparison", hold);
        const f = await open("the same fight, told by the DM", { desk: false });
        if (f.error) fail("7. the comparison fight started", f);
        else {
          await play(f, { turns: SONNET_TURNS, desk: false });
          const st = await fight();
          check(!st.desk && !usageLines(Math.floor(f.t)).some((l) => l.desk), "7. ... and no fight desk took it", st);
          const desk = long.use.filter((l) => String(l.kind).startsWith("fight:"));
          const dmInDesk = dmTurns(long.t, long.t1), sonnet = dmTurns(f.t, f.t1 + 5);
          const [dd, dm, ds] = [dollars(desk), dollars(dmInDesk), dollars(sonnet)];
          if (dd && dm && ds && sonnet.length) {
            const turns = desk.filter((l) => l.kind !== "fight:report").length + dmInDesk.length;
            // the DM's own turns in the desk's fight (the start, a hand-back's answer) are the DM's either way: both sides
            // count them at the DM's rate here, so a long DM conversation then does not decide it (#33's sixth run: 234K
            // in the desk's fight, 94K after a refresh in the comparison)
            const per = sum(ds) / sonnet.length, actual = sum(dd) + per * dmInDesk.length, told = per * turns;
            info(`7. on the desk: ${desk.length} desk turns ${usd(sum(dd))} and ${dmInDesk.length} DM turn(s) ${usd(sum(dm))} ` +
              `(counted at the DM's rate: ${usd(per * dmInDesk.length)}); ` +
              `the DM alone: ${sonnet.length} turns at ${usd(per, 4)} a turn, so about ${usd(told)} for the same ${turns} turns`);
            check(actual < told, `7. the fight cost less on the desk (${usd(actual)} against about ${usd(told)}, ` +
              `${(told / actual).toFixed(1)} times less)`);
          } else fail("7. both fights' turns were priced", { desk: desk.length, dm: dmInDesk.length, sonnet: sonnet.length });
        }
      } finally {
        await post("/fight", { mode: MODE, set: "sonnet", seconds: 0 }).catch(() => {});
        info("7. the sandbox's switch is back on fight-config.json");
      }
      await reset();
    }
  }
}
try { await checks(); }
catch (e) {
  fail("the checks ran to the end (one stopped part way: the sandbox is put back now)", String(e?.stack ?? e).slice(0, 600));
  try { await post("/fight", { mode: MODE, set: "sonnet", seconds: 0 }); } catch {}
  try { await reset(); } catch (e2) { info(`the reset after the stop failed too: ${e2?.message ?? e2}`); }
}

// ---------- back to the start ----------
await backToStart(prevScene, { keep: KEEP });
const now = await campaign();
const moved = before.filter((b) => { const n = now.find((x) => x.id === b.id); return !n || n.wounds !== b.wounds || n.adv !== b.adv || n.items !== b.items; });
check(!moved.length, "the campaign's PCs are untouched (Wounds, Advantage, items as before)", moved.map((b) => b.name));
finish();
