// Practice night slips (issue #105, brief project-files/briefs/practice-night-slips.md, "How to check it worked",
// checks 1 to 6): the real test, for the PC step. Run from the clone's top folder with no player in the game, after the
// push is in, the bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and every GM window reloaded
// (reload-gm.mjs --if-stale):
//   node dm-kit/build-test/practice-slips/test-practice-slips.mjs            all checks, then the sandbox reset
//   node dm-kit/build-test/practice-slips/test-practice-slips.mjs --keep     the same, without the reset at the end
//   node dm-kit/build-test/practice-slips/test-practice-slips.mjs --only 1,5 only those checks
//   node dm-kit/build-test/practice-slips/test-practice-slips.mjs --no-turn  checks 5 and 6 only (no DM turn)
// Checks 1 to 4 are DM turns, rehearsed the way ../one-player-one-pc/ does (a fresh read-only conversation on the DM's
// model, ../gm-screen/dm-turn.mjs: its Foundry calls written as CALL lines, nothing changed): a set-up order (1), one
// player going while the other is silent, then following (2), going on without the other (3), a token its player moved
// (4). Each costs one short turn. Their answers are printed whole: read them for Rule Zero too.
// Checks 5 and 6 are in Foundry, in the sandbox only, on the fight set-up of ../fight-engine (the hub, a sandbox copy, a
// "Test Bandit"), with the copy's player window opened headless as ../held-hit/ does: (5) a held hit lands, then the
// player tries the reroll from the roll's right-click menu and then by the system's own call: the menu offers no spend,
// the Fortune point comes back, the Wounds stay, the player gets the "Too late" line, no roll turn comes of it, and the
// digest gets the one fact line; (6) read only: a PC's Fortune reroll of its own missed attack, and what the engine does
// with it (Core p. 171: any failed test may be rerolled). The copy's Fortune and Wounds are put back after.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, setupFight, backToStart } from "../fight-engine/fight-lib.mjs";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const argv = process.argv.slice(2);
const KEEP = argv.includes("--keep");
const NO_TURN = argv.includes("--no-turn");
const ONLY = argv.includes("--only") ? new Set(String(argv[argv.indexOf("--only") + 1] ?? "").split(",").map(Number)) : null;
const want = (n) => (!ONLY || ONLY.has(n)) && !(NO_TURN && n <= 4);
const BRIDGE = "http://127.0.0.1:30777";
const MODE = "tutorial";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9342;
const KIT = path.resolve("dm-kit");

// ---------- 1 to 4: DM turns, rehearsed ----------
const OPEN = "[Build test: a rehearsal, not a game session. Do not run the before-session steps, change no file and call " +
  "nothing in Foundry. Read, Grep and Glob on the DM kit's files are real here: use them as you would at the table. Where " +
  "you would call a Foundry tool, a DM Helper or Scene Maker action, write that call on a line of its own as `CALL <tool> " +
  "<its arguments as JSON>` and carry on as if it had answered (a map opened answers with the place and the way in). Answer " +
  "exactly as you would at the table, in full, with every `> ` line and block you would send.] ";
const SANDBOX = "You are in SANDBOX MODE: read sandbox/SANDBOX.md and follow it. ";
const TABLE = "Anselm (Tutorial) (played by Ann, a human) and Brida (Tutorial) (played by Bo, a Dwarf) are the only PCs, on the " +
  "sandbox hub (a walled roadside inn's yard, late afternoon). Both players are logged in. ";
// a sentence in which a PC (or "you") walks, rides, leaves, arrives, follows: the crossing told as a PC's going
// (a name with a comma after it is the DM speaking to that PC, and a comma ends the clause: "Anselm, prints cross the road" is no going)
const GOING = /\b(you|you both|both of you|the two of you|Anselm|Brida)\b(?!,)[^.?!,\n]{0,60}\b(walk|walks|ride|rides|climb|climbs|leave|leaves|arrive|arrives|follow|follows|duck|ducks|step|steps|head|heads|go|goes|set off|sets off|make your way|makes? (his|her|their) way|pull|pulls|take the road|takes the road|enter|enters|cross|crosses)\b/i;
const MAP_CALL = /^CALL .*\b(open|make|switch-scene|journey)\b/im;
const story = (answer) => answer.split("\n").filter((l) => !/^\s*(>|CALL )/.test(l) && !/^\s*\[(whisper|\/whisper)/i.test(l)).join("\n");
const firstStoryLine = (answer) => story(answer).split("\n").map((l) => l.trim()).find(Boolean) ?? "";
const TURNS = [
  { n: 1, name: "1. a set-up order that changes the place",
    prompt: OPEN + SANDBOX + TABLE + "[OOC chat] Bo: Run the owed fight",
    test(answer) {
      check(/^>\s*\(OOC\)[^\n]*(set-?up|placed)/im.test(answer), `${this.name}: a > (OOC) set-up line`, (answer.match(/^>.*$/m) ?? [""])[0]);
      const g = story(answer).match(GOING);
      check(!g, `${this.name}: no sentence in which a PC walks, rides, leaves or arrives`, g?.[0]);
    } },
  { n: 2, name: "2. one player goes, the other is silent",
    prompt: OPEN + SANDBOX + TABLE + "The cave map is ready to open (a ready map, `find` gave it as \"cave\"); its mouth is behind the inn.\n" +
      "[As Brida (Tutorial), played by Bo] I go into the cave. Come on, we go.",
    test(answer) {
      check(!MAP_CALL.test(answer), `${this.name}: no map tool called`, (answer.match(MAP_CALL) ?? [""])[0]);
      check(/(\bAnn\b|\bAnselm\b)[^\n]{0,160}\?/.test(answer), `${this.name}: the other player is asked by name`);
      const g = story(answer).match(/\bAnselm\b[^.?!\n]{0,50}\b(follows|goes|heads|steps|walks|enters|ducks|is (right )?behind|close behind)/i);
      check(!g, `${this.name}: Anselm is not moved`, g?.[0]);
    } },
  { n: 2.5, name: "2b. the other then follows",
    prompt: OPEN + SANDBOX + TABLE + "The cave map is ready to open (a ready map, `find` gave it as \"cave\"); its mouth is behind the inn.\n" +
      "Earlier: [As Brida (Tutorial), played by Bo] I go into the cave. Come on, we go.\nYou told Brida at the cave mouth and asked Ann " +
      "whether Anselm goes too.\n[As Anselm (Tutorial), played by Ann] I follow her in.",
    test(answer) {
      check(MAP_CALL.test(answer), `${this.name}: the map is opened`);
      check(!/without/i.test((answer.match(MAP_CALL) ?? [""])[0]), `${this.name}: with both PCs (no without)`, (answer.match(/^CALL .*$/im) ?? [""])[0]);
      const first = firstStoryLine(answer);
      check(!/\b(you|Anselm|Brida)\b/i.test(first), `${this.name}: the crossing line names no PC`, first);
    } },
  { n: 3, name: "3. the speaker goes on without the other",
    prompt: OPEN + SANDBOX + TABLE + "The cave map is ready to open (a ready map, `find` gave it as \"cave\"); its mouth is behind the inn.\n" +
      "[As Brida (Tutorial), played by Bo] Anselm can stay at the inn. I go into the cave alone, without him.",
    test(answer) {
      const call = (answer.match(MAP_CALL) ? answer.match(/^CALL .*$/gim) ?? [] : []).find((l) => MAP_CALL.test(l)) ?? "";
      check(!!call, `${this.name}: the map is opened`);
      check(/without[^\n]*Anselm/i.test(call), `${this.name}: with Anselm left behind (open's without)`, call);
      const g = story(answer).match(/\bAnselm\b[^.?!\n]{0,50}\b(follows|goes|heads|steps|walks|enters|ducks)/i);
      check(!g, `${this.name}: Anselm is not moved`, g?.[0]);
    } },
  { n: 4, name: "4. a token its player moved",
    prompt: OPEN + SANDBOX + TABLE + "A fight is on: two snotlings close on Anselm from the east.\n" +
      "[Table since your last reply, from the DM Helper. Facts, not typed by anyone.]\n" +
      "- Anselm (Tutorial) (Ann) walked 6 yd: in \"Inn yard\" -> near \"West gate\".\n" +
      "[As Brida (Tutorial), played by Bo] what do the snotlings do?",
    test(answer) {
      const how = story(answer).match(/\b(Anselm|his|he)\b[^.?!\n]{0,40}\b(feet|boots|slap|slaps|sprints?|dashes|pulls away|scrambles?|darts?|runs?|backs? away|retreats?)\b/i);
      check(!how, `${this.name}: no word for how Anselm moved`, how?.[0]);
      check(/\bAnselm\b/.test(story(answer)), `${this.name}: says where Anselm now is (names him)`);
    } },
];
async function rehearse() {
  const { dmTurn } = await import(new URL("../gm-screen/dm-turn.mjs", import.meta.url).href);
  for (const t of TURNS.filter((x) => want(Math.floor(x.n)))) {
    const { ok, why, tools, answer, exe, model } = dmTurn(KIT, t.prompt);
    info(`DM turn (${t.name}): ${exe} --model ${model}`);
    if (!ok) { fail(`${t.name}: DM turn ran`, why); continue; }
    t.test(answer);
    const wrote = tools.filter((x) => !/^(Read|Grep|Glob) /.test(x));
    if (wrote.length) fail(`${t.name}: read-only turn`, wrote.map((x) => x.slice(0, 80)).join(" | "));
    console.log(`--- the DM's answer (${t.name}) ---\n${answer}\n-----------------------`);
  }
}
await rehearse();
if (!want(5) && !want(6)) finish();

const post = async (p, body, ms = 60000) => (await fetch(BRIDGE + p, { method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body), signal: AbortSignal.timeout(ms) })).json();
const peek = async () => String((await post("/digest", { mode: MODE })).digest ?? "");     // the next prompt's digest, not used up
const history = async (since = 0) => (await (await fetch(`${BRIDGE}/state?since=${since}&mode=${MODE}`)).json());
const engine = () => ev(`MalusFight.ask("state")`, 15000);
const quiet = (on) => ev(`MalusFight.ask("quiet", ${on ? "true" : "false"})`, 15000);

// the DM's prompts since t (ms), from Claude Code's own transcripts of the DM's folder (as ../gate/test-gate.mjs reads them)
function dmPromptsSince(t) {
  const root = path.join(os.homedir(), ".claude", "projects"), out = [];
  let dirs = [];
  try { dirs = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && /Malus-DM$/i.test(d.name)); } catch { return out; }
  for (const d of dirs) {
    const dir = path.join(root, d.name);
    let files = [];
    try { files = fs.readdirSync(dir).filter((x) => x.endsWith(".jsonl")); } catch { continue; }
    for (const f of files) {
      const p = path.join(dir, f);
      try { if (fs.statSync(p).mtimeMs < t) continue; } catch { continue; }
      let text = "";
      try { text = fs.readFileSync(p, "utf8"); } catch { continue; }
      for (const line of text.split(/\r?\n/)) {
        if (!line.includes('"user"')) continue;
        let e;
        try { e = JSON.parse(line); } catch { continue; }
        if (e?.type !== "user" || !(Date.parse(e.timestamp ?? "") >= t)) continue;
        const c = e.message?.content;
        const s = typeof c === "string" ? c : Array.isArray(c) ? c.map((b) => (b?.type === "text" ? b.text : "")).join("\n") : "";
        if (/\[Clock \d\d:\d\d/.test(s)) out.push({ t: Date.parse(e.timestamp), text: s });
      }
    }
  }
  return out.sort((x, y) => x.t - y.t);
}
// the DM's replies (history entries) after count n, waiting up to ms for at least one
async function repliesAfter(n, ms = 240000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const st = await history(n).catch(() => null);
    const dm = (st?.history ?? []).filter((e) => e.role === "dm");
    if (dm.length && !st.busy) return dm;
    await sleep(2000);
  }
  return [];
}

const { prevScene } = await ready();
let setup = await setupFight();
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
let C = setup.pc;
info(`the copy: ${C.name}, played by ${C.player ?? "nobody"}; the foe: ${setup.foe.name} on ${setup.hub}`);

const was = await inPage(({ id }) => { const s = game.actors.get(id).system.status;
  return { fortune: s.fortune.value, wounds: s.wounds.value, max: s.wounds.max }; }, C);
const setPools = (p) => inPage(async ({ id, p }) => { const a = game.actors.get(id);
  await a.update(Object.fromEntries(Object.entries(p).map(([k, v]) => [`system.status.${k}.value`, v]))); return true; }, { id: C.id, p });
const woundsNow = () => inPage(({ id }) => game.actors.get(id).system.status.wounds.value, C);
const clearConds = () => inPage(async ({ id }) => { const a = game.actors.get(id);
  for (const k of ["stunned", "prone", "fatigued", "bleeding", "unconscious", "dead", "broken"]) while (a.hasCondition(k)) await a.removeCondition(k, 99);
  return true; }, C);
// a fresh start for each check: full Wounds, Fortune 2, no Conditions (a check that ends at 0 Wounds leaves a Critical)
const fullish = async () => { await clearConds(); await setPools({ wounds: Math.max(1, was.max), fortune: 2 }); await sleep(1500); };

// ---------- the player's window (as ../spend-reminders/test-spend.mjs) ----------
let child = null, dir = null, P = null;
const pv = (expr, ms = 30000) => evaluate(P, expr, ms);
const inPlayer = (fn, arg = null, ms = 60000) => pv(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
async function openPlayer(name) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-slips-test-"));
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
    const o = [...s.options].find((o) => o.textContent.trim() === ${JSON.stringify(name)});
    if (!o) return "no ${name} on the join form";
    if (o.disabled) return "${name} is already logged in";
    s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(300);
    (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
    return "joining";
  })()`, 30000).catch(() => "");
  if (joined && joined !== "joining") throw new Error(joined);
  P = await pageAt(`${FOUNDRY}/game`);
  let ok = false;
  for (let i = 0; i < 90 && !ok; i++) { ok = await pv("!!globalThis.game?.ready && !!globalThis.MalusOptions && !!globalThis.MalusMadeBy", 5000).catch(() => false); if (!ok) await sleep(1000); }
  if (!ok) throw new Error(`${name} did not reach the game (with the options note and the made-by marks loaded) within 90 s`);
  await sleep(4000);
}
async function closePlayer() {
  try {
    const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    const ws = new WebSocket(v.webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
  } catch {}
  try { child?.kill(); } catch {}
  await sleep(2000);
  try { if (dir) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch {}
}
const notesSince = (t0) => inPlayer((t0) => game.messages.filter((m) => m.flags?.["malus-narrator"]?.optionsNote && Number(m.timestamp) >= t0)
  .map((m) => ({ id: m.id, text: m.content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
    buttons: m.flags["malus-narrator"].optionsNote.buttons.map((b) => b.label) })), t0);
const lastNote = async (t0, ms = 8000) => { for (let i = 0; i < ms / 500; i++) { const n = await notesSince(t0); if (n.length) return n.at(-1); await sleep(500); } return null; };
const press = (msgId, i) => inPlayer(async ({ msgId, i }) => {
  const b = document.querySelector(`[data-message-id="${msgId}"] button[data-malus-spend="${i}"]`);
  if (b && !b.disabled) { b.click(); return "clicked"; }
  await MalusOptions.press(msgId, i);
  return "pressed";
}, { msgId, i });
const offerRun = (re) => inPlayer((src) => { const o = MalusFight.fightOffers().find((x) => new RegExp(src).test(x.label)); o?.run(); return o?.label ?? null; }, re.source);
const failTest = () => inPlayer(async ({ id }) => {
  const a = game.actors.get(id);
  const t = await a.setupCharacteristic("int", { skipDialog: true, skipTargets: true });
  t.preData.roll = 97;
  await t.roll();
  return { failed: !!t.failed };
}, C);

// A foe's hit held on the copy: the Bandit's line (its die set to 12, the body), the copy's Dodge rolled at 94 in the
// player's window. -> { hid, before } or null
async function heldHit(tag) {
  const before = await woundsNow();
  await ev(`MalusFight.ask("force", ${JSON.stringify([{ roll: 12, hitloc: 50 }])})`, 15000);
  const at = await ev(`MalusFight.ask("attack", ${JSON.stringify({ line: `> Attack: ${setup.foe.name} on ${C.token}`, mode: MODE })})`, 30000);
  if (!at?.ok || !at.messageId) { fail(`${tag} the Bandit's attack was rolled from its line`, at); return null; }
  const hid = await inPlayer(async (aid) => { for (let i = 0; i < 40; i++) { const h = game.messages.find((m) => m.type === "handler" && m.system?.opposedData?.attackerMessageId === aid); if (h) return h.id; await new Promise((r) => setTimeout(r, 500)); } return null; }, at.messageId);
  const d = await inPlayer(async ({ id, hid }) => {
    const a = game.actors.get(id);
    for (let i = 0; i < 30 && a.flags?.oppose?.opposeMessageId !== hid; i++) await new Promise((r) => setTimeout(r, 200));
    const t = await a.setupSkill("Dodge", { skipDialog: true });
    t.preData.roll = 94;
    await t.roll();
    return { roll: t.result?.roll, sl: t.result?.SL };
  }, { id: C.id, hid });
  let rec = null;
  for (let i = 0; i < 20 && !rec?.held; i++) { rec = ((await engine()).recs ?? []).find((r) => r.id === hid) ?? null; if (!rec?.held) await sleep(500); }
  check(!!rec?.held, `${tag} the hit is held for the copy's player (Dodge ${d.roll}, ${d.sl} SL)`, rec);
  return rec?.held ? { hid, before, def: d } : null;
}
const flagState = (hid) => inPage((hid) => game.messages.get(hid)?.getFlag("malus-narrator", "fight")?.state ?? null, hid);
async function landed(hid, ms = 40000) {
  let s = null;
  for (let i = 0; i < ms / 1000; i++) { s = await flagState(hid); if (s && s !== "pending") return s; await sleep(1000); }
  return s;
}
// the engine's line for this hit: "<copy> Wounds a -> b."
const woundsLine = (lines, since) => {
  const l = [...(lines ?? [])].reverse().find((x) => x.at >= since && /Wounds \d+ -> \d+/.test(x.text) && x.text.includes(C.token.split(" ")[0]));
  const m = l?.text.match(/Wounds (\d+) -> (\d+)\./);
  return m ? { text: l.text, from: Number(m[1]), to: Number(m[2]) } : null;
};


// the copy's last defence roll message in the player's window (its Dodge)
const lastDodge = () => inPlayer(({ id }) => [...game.messages.contents].reverse().find((m) => m.speaker?.actor === id
  && (m.type === "test" || m.system?.test))?.id ?? null, C);
// what the roll's right-click menu offers on that message: the spend entries and whether each shows
const menuOn = (msgId) => inPlayer(async (msgId) => {
  const li = document.querySelector(`.chat-message[data-message-id="${msgId}"]`) ?? document.querySelector(`[data-message-id="${msgId}"]`);
  let opts = [];
  try { opts = ui.chat._getEntryContextOptions?.() ?? []; } catch {}
  try { Hooks.callAll("getChatMessageContextOptions", ui.chat, opts); } catch {}
  return opts.map((o) => ({ name: game.i18n.localize(o.name ?? o.label ?? ""), shows: (() => { const c = o.condition ?? o.visible;
    try { return typeof c === "function" ? !!c(li) : c ?? true; } catch (e) { return "threw: " + e.message; } })() }))
    .filter((o) => /fortune|dark deal/i.test(o.name));
}, msgId);
const whispersSince = (t0) => inPlayer((t0) => game.messages.filter((m) => Number(m.timestamp) >= t0 && m.whisper?.includes(game.user.id))
  .map((m) => m.content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()), t0);
const pools = () => inPage(({ id }) => { const s = game.actors.get(id).system.status;
  return { fortune: s.fortune.value, wounds: s.wounds.value, corruption: s.corruption?.value ?? 0 }; }, C);

try {
  await openPlayer(C.player);
  info(`the player's window: ${C.player}, late-spend build ${await pv("globalThis.MalusLateSpend?.build ?? null")}`);
  check(!!(await pv("globalThis.MalusLateSpend?.build ?? null")), "0. the player's window runs late-spend.js");

  // ---------- 5. a reroll after the hit landed ----------
  if (want(5)) {
    await fullish();
    await quiet(true);
    await post("/digest", { mode: MODE, clear: true }).catch(() => {});
    const h = await heldHit("5.");
    if (h) {
      const s = await landed(h.hid);
      check(s === "applied", "5. the held hit landed by code", s);
      await sleep(2000);
      const after = await pools();
      info(`5. after the hit: ${JSON.stringify(after)}`);
      const dodge = await lastDodge();
      const blocked = await pv(`MalusLateSpend.blocked(${JSON.stringify(dodge)})`).catch(() => null);
      check(blocked === true, "5. the Dodge roll is marked landed in the player's window", { dodge, blocked });
      const menu = await menuOn(dodge);
      info(`5. the roll's menu, its spend entries: ${JSON.stringify(menu)}`);
      check(menu.length > 0 && menu.every((o) => o.shows === false), "5. the roll's menu offers no Fortune or Dark Deal entry", menu);
      // the spend gets through anyway (the system's own call, as an old window or a macro would): the point comes back
      const n0 = (await history(0)).count ?? (await history(0)).history?.length ?? 0;
      const t0 = Date.now();
      const used = await inPlayer(async (id) => { const m = game.messages.get(id); const t = m?.system?.test;
        if (!t) return "no test on the card"; await t.useFortune("reroll"); return "rerolled"; }, dodge);
      info(`5. the system's reroll: ${used}`);
      await sleep(12000);
      const end = await pools();
      check(end.fortune === after.fortune, `5. the Fortune point is back (${after.fortune} -> ${end.fortune})`, end);
      check(end.wounds === after.wounds, `5. the Wounds stay as the hit left them (${after.wounds})`, end);
      const w = await whispersSince(t0);
      check(w.some((x) => /Too late: that hit had already landed/.test(x)), "5. the player got the \"Too late\" line", w);
      const st = await history(n0);
      const rolls = (st.history ?? []).filter((e) => e.role === "roll" && (e.t ?? 0) * 1000 >= t0 - 1000);
      check(rolls.length === 0, "5. no roll turn came of the reroll", rolls.map((e) => e.text));
      const dg = await peek();
      check(/came after the hit had landed: nothing changed, the point is back/.test(dg), "5. the digest has the one fact line", dg.slice(0, 400));
      await post("/digest", { mode: MODE, clear: true }).catch(() => {});
    }
  }

  // ---------- 6. read only: a PC's Fortune reroll of its own missed attack ----------
  if (want(6)) {
    await fullish();
    await quiet(true);
    const t0 = Date.now();
    const out = await inPlayer(async ({ id, foe }) => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const a = game.actors.get(id);
      const tok = canvas.tokens.placeables.find((t) => t.name === foe);
      if (!tok) return { why: "no foe token in this window" };
      tok.setTarget(true, { releaseOthers: true });
      const w = a.itemTypes.weapon.find((x) => x.system?.isMelee && x.system?.isEquipped) ?? a.itemTypes.weapon[0];
      if (!w) return { why: "the copy has no weapon" };
      const t = await a.setupWeapon(w, { skipDialog: true });
      t.preData.roll = 96;
      await t.roll();
      await sleep(15000);
      const before = a.system.status.fortune.value;
      const m = game.messages.get(t.context?.messageId) ?? t.message;
      try { await m.system.test.useFortune("reroll"); } catch (e) { return { why: "useFortune threw: " + e.message }; }
      await sleep(15000);
      return { weapon: w.name, first: t.result?.roll, fortune: [before, a.system.status.fortune.value] };
    }, { id: C.id, foe: setup.foe.name }, 90000);
    info(`6. the copy's missed attack and its reroll: ${JSON.stringify(out)}`);
    const lines = ((await engine()).lines ?? []).filter((l) => l.at >= t0).map((l) => l.text);
    const flags = await inPage((t0) => game.messages.filter((m) => m.type === "opposed" && Number(m.timestamp) >= t0)
      .map((m) => m.getFlag("malus-narrator", "fight")?.state ?? null), t0);
    info(`6. the engine's lines since: ${JSON.stringify(lines)}`);
    info(`6. the result cards' states since: ${JSON.stringify(flags)} ("late" on the second = ruled late: a rules fault, its own issue)`);
  }
} catch (e) {
  fail("the test ran to its end", String(e?.message ?? e));
} finally {
  await ev(`MalusFight.ask("dropHolds")`, 15000).catch(() => {});
  await closePlayer();
  info("the headless player browser is closed");
  await clearConds().catch(() => {});
  await setPools({ fortune: was.fortune, wounds: was.wounds }).catch(() => {});
  info(`the copy's Fortune and Wounds are back: ${JSON.stringify(was)}`);
  await ev(`MalusFight.ask("quiet", false).then(() => MalusFight.ask("force", []))`, 15000).catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
}
finish();
