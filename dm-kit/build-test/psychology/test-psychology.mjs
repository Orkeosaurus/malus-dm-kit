// Psychology (issue #91, brief project-files/briefs/psychology.md, "The PC step", checks 1 to 22): the real test in
// Foundry, for the PC step. Check 22's macro is ../sandbox/test-check.mjs, run beside it.
// Run from the clone's top folder with no player in the game, after the push is in, every GM window reloaded
// (reload-gm.mjs) and the bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/psychology/test-psychology.mjs           all checks, then the clean-up and the sandbox reset
//   node dm-kit/build-test/psychology/test-psychology.mjs --keep    the same, without the reset at the end
//   node dm-kit/build-test/psychology/test-psychology.mjs --sound   the sting is really played (else it is muted and
//                                                                    only its record is read: no sound in a PC test)
// Needs: Foundry up with the Malus world and the test sandbox, the hidden Claude login (Edge, CDP 9333), the DM bridge,
// and the sandbox copy's player login without a password (that player is logged in from a brand-new headless Edge, as
// ../tests-by-code/ does: the "player's window").
// What it does, in the sandbox only, with no DM turn (the table's window keeps its lines: MalusPsych.ask "quiet", and
// the test engine's and the round end's): the set-up of ../fight-engine without a fight (the hub, one player's sandbox
// copy, a "Test Bandit" beside it), then its own creatures, each a copy of the Core "Human" flagged world.psychTest
// with one trait added (a test fixture, never a book's stat block): "zz Psych Troll" (Fear 2), "zz Psych Horror"
// (Terror 3), "zz Psych Champion" (friendly, Fear 1), "zz Psych Friend" (friendly), "zz Psych Bystander" (neutral,
// Fear 3). They are binned at the end (moved to "Build bin", never deleted); their tokens are taken off the hub.
// Dice: an NPC's Cool Test is forced through the test engine (MalusTests.forced); the system rolls a Fear's own
// Extended Test itself and a player's roll is the player's, so those are read from what they gave, never forced.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, setupFight, backToStart, reloadClaude, campaign, install, freeBlock } from "../fight-engine/fight-lib.mjs";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODDIR = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
const BUILD = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(MODDIR, "psych.js"), "utf8"))?.[1] ?? null;
const KEEP = process.argv.includes("--keep"), SOUND = process.argv.includes("--sound");
const BRIDGE = "http://127.0.0.1:30777";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9341;
const rx = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");   // a name inside a pattern ("Gundrik (Tutorial)")
const j = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };

async function bridge(p, body) {
  const r = await fetch(BRIDGE + p, body === undefined ? { cache: "no-store" } : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) });
  return r.json();
}
async function waitFor(fn, ms = 15000, step = 500) {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) { try { v = await fn(); if (v) return v; } catch {} await sleep(step); }
  return v;
}
const dmState = async () => { const s = await bridge("/state?mode=tutorial&since=999999"); return { busy: !!s.busy, count: s.count }; };

// ---------- 0. the table and the build ----------
const { prevScene } = await ready();
let here = await ev("globalThis.MalusPsych?.build ?? null");
if (here !== BUILD) {
  info(`this login runs psychology build ${here ?? "none"}: reloading it`);
  if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
  here = await ev("globalThis.MalusPsych?.build ?? null");
}
await inPage(install);
check(here === BUILD, `0. this login runs ${BUILD}`, here);
if (here !== BUILD) finish();
const ask = (run, args = null) => ev(`MalusPsych.ask(${JSON.stringify(run)}, ${JSON.stringify(args)})`, 120000);
const askT = (run, args = null) => ev(`MalusTests.ask(${JSON.stringify(run)}, ${JSON.stringify(args)})`, 30000);
let tw;
try { tw = await ask("state"); } catch (e) { tw = { error: e.message }; }
check(tw?.build === BUILD, `0. the table's window (${tw?.user ?? "?"}) runs ${BUILD} (a Gamemaster window open since before the push needs reload-gm.mjs)`, tw);
if (tw?.build !== BUILD) finish();
const before = await campaign();
const owedBefore = (await askT("state")).owed;

const setup = await setupFight({ tracker: false });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const C = setup.pc, FO = setup.foe;
info(`the copy: ${C.name} (token ${C.token}), played by ${C.player ?? "nobody"}; the NPC: ${FO.name} on ${setup.hub}`);
await ask("quiet", true); await ask("reset"); await askT("quiet", true); await ask("mute", !SOUND);
await askT("quiet", true);
await ev("(MalusPsych.quiet = true, MalusTests.quiet = true, globalThis.MalusRoundEnd && (MalusRoundEnd.quiet = true), true)");

// ---------- this test's creatures ----------
const blk = await freeBlock(9, 5);
if (blk.error) { fail("set-up: room on the hub", blk.error); await backToStart(prevScene, { keep: true }); finish(); }
const made = await inPage(async ({ blk, bandit }) => {
  const hub = window.__ft.hub(), gs = blk.gs;
  const base = game.actors.get(hub.tokens.get(bandit).actorId).toObject();
  delete base._id;
  const F = { psychTest: true, sandbox: true };
  const trait = (name, value) => ({ name, type: "trait", img: "systems/wfrp4e/icons/blank.png", system: { specification: { value: String(value) } } });
  const out = {};
  const mk = async (key, name, side, c, r, items = [], more = {}) => {
    let a = game.actors.find((x) => x.name === name && x.getFlag("world", "psychTest") && !x.getFlag("world", "buildBin"));
    if (!a) a = await Actor.create({ ...base, name, folder: null, ownership: { default: 0 }, flags: { ...(base.flags ?? {}), world: F },
      items: [...(base.items ?? []), ...items], prototypeToken: { ...(base.prototypeToken ?? {}), name, actorLink: false, disposition: side } }, { skipSpecialisationChoice: true });
    for (const old of hub.tokens.filter((t) => t.name === name)) await old.delete();
    const td = await a.getTokenDocument({ name, x: blk.x + c * gs, y: blk.y + r * gs, disposition: side, hidden: true, ...more });
    const [t] = await hub.createEmbeddedDocuments("Token", [td.toObject()]);
    await window.__ft.place(t, blk.x + c * gs, blk.y + r * gs);
    out[key] = { id: t.id, name, actor: a.id, uuid: hub.tokens.get(t.id).actor.uuid };
  };
  await mk("troll", "zz Psych Troll", -1, 0, 0, [trait("Fear", 2)]);
  await mk("horror", "zz Psych Horror", -1, 2, 0, [trait("Terror", 3)]);
  await mk("champion", "zz Psych Champion", 1, 4, 0, [trait("Fear", 1)]);
  await mk("friend", "zz Psych Friend", 1, 6, 0);
  await mk("bystander", "zz Psych Bystander", 0, 8, 0, [trait("Fear", 3)]);
  // a second Troll of the same actor, for "one Fear for a kind"
  const a = game.actors.get(out.troll.actor);
  const td = await a.getTokenDocument({ name: "zz Psych Troll 2", x: blk.x, y: blk.y + 2 * gs, disposition: -1, hidden: true });
  const [t2] = await hub.createEmbeddedDocuments("Token", [td.toObject()]);
  await window.__ft.place(t2, blk.x, blk.y + 2 * gs);
  out.troll2 = { id: t2.id, name: "zz Psych Troll 2", actor: a.id, uuid: hub.tokens.get(t2.id).actor.uuid };
  out.hub = hub.id;
  return out;
}, { blk, bandit: FO.token }, 120000);
info(`made on the hub (all hidden): ${Object.values(made).filter((x) => x?.name).map((x) => x.name).join(", ")}`);
const M = made;
const show = (ids, hidden = false) => inPage(async ({ ids, hidden }) => { const hub = window.__ft.hub(); await hub.updateEmbeddedDocuments("Token", ids.map((id) => ({ _id: id, hidden }))); await window.__ft.sleep(600); return true; }, { ids, hidden });
// the sheets as the checks read them
const sheet = (uuid) => inPage(({ uuid }) => { const a = fromUuidSync(uuid); return a ? { name: a.name,
  fears: a.items.filter((i) => i.type === "extendedTest").map((i) => ({ id: i.id, item: i.name, name: i.flags?.wfrp4e?.fearName ?? null, kind: i.flags?.["malus-narrator"]?.fearKind ?? null,
    target: Number(i.system?.SL?.target), sl: Number(i.system?.SL?.current) })),
  broken: Number(a.hasCondition?.("broken")?.conditionValue ?? 0) } : null; }, { uuid });
// everything this test put on a sheet goes: Fears, Broken, the hub's memory, this test's owed entries
const clean = () => inPage(async ({ uuids }) => {
  const hub = window.__ft.hub();
  for (const u of uuids) {
    const a = fromUuidSync(u); if (!a) continue;
    const ids = a.items.filter((i) => i.type === "extendedTest" && (i.flags?.["malus-narrator"]?.fearKind || i.flags?.wfrp4e?.fearName !== undefined)).map((i) => i.id);
    if (ids.length) await a.deleteEmbeddedDocuments("Item", ids);
    for (let n = 0; n < 12 && a.hasCondition?.("broken"); n++) await a.removeCondition("broken");
    try { await MalusTests.dropOwed({ actor: a }); } catch {}
  }
  if (hub.getFlag("world", "malusPsych")) await hub.unsetFlag("world", "malusPsych");
  for (const t of hub.tokens) if (t.getFlag("world", "malusFearHold")) await t.unsetFlag("world", "malusFearHold");
  return true;
}, { uuids: [C.uuid, FO.uuid, ...Object.values(M).filter((x) => x?.uuid).map((x) => x.uuid)] }, 60000);
const tableLines = async () => (await ask("state")).tableLines.map((l) => l.text);
// the DM's lines kept in the table's window: Psychology's own, and the test engine's (a rolled owed test's line carries
// what the rule's handler answered)
const dmLines = async () => [...(await ask("state")).lines, ...(await askT("state")).lines].sort((a, b) => a.at - b.at).map((l) => l.text);
const whispers = (t0) => inPage(({ t0 }) => game.messages.filter((m) => Number(m.timestamp) >= t0 && String(m.speaker?.alias ?? "").toLowerCase() === "fear & terror").length, { t0 });

// ---------- the player's window (as ../tests-by-code) ----------
let child = null, dir = null, P = null;
const pv = (expr, ms = 30000) => evaluate(P, expr, ms);
const inPlayer = (fn, arg = null, ms = 60000) => pv(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
async function playerPage() {
  for (let i = 0; i < 60 && !P; i++) {
    try { const ps = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); P = ps.find((x) => x.type === "page" && x.url.startsWith(`${FOUNDRY}/game`)) ?? null; } catch {}
    if (!P) await sleep(1000);
  }
  if (!P) throw new Error("the headless Edge has no game page");
  let ok = false;
  for (let i = 0; i < 90 && !ok; i++) { ok = await pv("!!globalThis.game?.ready && !!globalThis.MalusPsych && !!globalThis.canvas?.ready", 5000).catch(() => false); if (!ok) await sleep(1000); }
  if (!ok) throw new Error("the player did not reach the game (with Psychology loaded) within 90 s");
  await sleep(5000);
}
async function openPlayer(name) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-psych-test-"));
  child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1400,900", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore" });
  let join = null;
  for (let i = 0; i < 60 && !join; i++) {
    try { const ps = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); join = ps.find((x) => x.type === "page" && x.url.startsWith(`${FOUNDRY}/join`)) ?? null; } catch {}
    if (!join) await sleep(1000);
  }
  if (!join) throw new Error("the headless Edge has no join page");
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
  await playerPage();
}
async function closePlayer() {
  try {
    const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    const ws = new WebSocket(v.webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
  } catch {}
  try { child?.kill(); } catch {}
  child = null; P = null;
  await sleep(2500);
  try { if (dir) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch {}
}
const dialogs = () => inPlayer(({ id }) => [...(foundry.applications.instances?.values?.() ?? [])]
  .filter((a) => typeof a?.bypass === "function" && a.actor?.id === id)
  .map((a) => ({ title: String(a.title ?? "").slice(0, 120), difficulty: a.fields?.difficulty ?? null, slBonus: a.fields?.slBonus ?? null, opened: Date.now() })), C);
const closeDialogs = () => inPlayer(async ({ id }) => { let n = 0;
  for (const a of [...(foundry.applications.instances?.values?.() ?? [])]) if (typeof a?.bypass === "function" && a.actor?.id === id) { try { await a.close(); n++; } catch {} }
  return n; }, C);
const rollDialog = () => inPlayer(async ({ id }) => {
  const app = [...(foundry.applications.instances?.values?.() ?? [])].find((a) => typeof a?.bypass === "function" && a.actor?.id === id);
  if (!app) return "no window";
  try { await app.constructor.submit.call(app, null); return "submit"; }
  catch (e) { try { app.element?.querySelector?.("button[type=submit], button[data-action=submit]")?.click(); } catch {} return `button (submit threw: ${String(e?.message ?? e).slice(0, 80)})`; }
}, C);
const goldButtons = () => inPlayer(() => [...document.querySelectorAll(".mdm-preset button, .mdm-chat-preset button")]
  .filter((b) => !b.closest("[hidden]")).map((b) => b.textContent.trim()).filter((t) => /^Roll /.test(t) && !window.__left?.includes(t)));
const pressGold = () => inPlayer(async ({ id }) => {
  const b = [...document.querySelectorAll(".mdm-preset button, .mdm-chat-preset button")].find((x) => !x.closest("[hidden]") && /^Roll /.test(x.textContent.trim()) && !window.__left?.includes(x.textContent.trim()));
  if (b) { b.click(); return "clicked"; }
  const e = MalusTests.owedFor(game.actors.get(id))[0];
  if (!e) return "nothing owed here";
  MalusTests.openOwed(e.id);
  return "opened by the same call (the button is not drawn in this window)";
}, C);
const myOwed = async () => (await askT("state")).owed.filter((e) => e.actorId === C.id);
const helper = (args) => inPage(async (args) => String(await game.macros.getName("DM Helper").execute({ args })), { ...args, space: "sandbox" }, 60000);
const copyTok = () => inPage(({ id }) => { const t = window.__ft.hub().tokens.find((x) => x.actorId === id); return { id: t.id, x: t.x, y: t.y, name: t.name }; }, C);
const lastTable = async () => inPage(() => { const m = game.messages.filter((x) => x.speaker?.alias === "Fear and Terror").at(-1); return m ? { at: Number(m.timestamp), text: String(m.content).replace(/<[^>]+>/g, "") } : null; });

let combatOn = false;
try {
  // ---------- 1. the probe ----------
  const probe = await inPage(async ({ pc, troll }) => {
    const a = game.actors.get(pc), t = fromUuidSync(troll);
    const fear = game.wfrp4e?.config?.systemItems?.fear ?? null;
    const scripts = (fear?.effects ?? []).flatMap((e) => (e.system?.scriptData ?? e.flags?.wfrp4e?.scriptData ?? []).map((s) => ({ trigger: s.trigger, script: String(s.script ?? "").slice(0, 160), hide: String(s.options?.hideScript ?? s.options?.dialog?.hideScript ?? "").slice(0, 120), activate: String(s.options?.activateScript ?? s.options?.dialog?.activateScript ?? "").slice(0, 120) })));
    const exists = async (src) => { try { return (await fetch(src, { method: "HEAD" })).ok; } catch { return false; } };
    const D = MalusEffects.planTerror();
    const pack = game.packs.get("wfrp4e-core.actors"), idx = pack ? await pack.getIndex() : [];
    const core = {};
    for (const n of ["Troll", "Ogre", "Giant", "Dragon"]) { const e = idx.find((i) => i.name === n); if (!e) continue; const d = await pack.getDocument(e._id);
      core[n] = { size: d.system?.details?.size?.value ?? null, sizeNum: d.sizeNum ?? null, traits: d.items.filter((i) => i.type === "trait" && /^(fear|terror|size)/i.test(i.name)).map((i) => `${i.name} ${i.system?.specification?.value ?? ""}`.trim()) }; }
    return { system: game.system.version, fearItem: fear ? { name: fear.name, type: fear.type, target: fear.system?.SL?.target } : null, scripts,
      applyFear: typeof a.applyFear === "function", applyTerror: typeof a.applyTerror === "function", setupExtendedTest: typeof a.setupExtendedTest === "function",
      trollFacts: MalusPsych.facts(window.__ft.hub().tokens.find((x) => x.actor?.uuid === troll)), pcTraits: MalusPsych.psychTraits(a), pcSize: a.sizeNum ?? null,
      immunity: (await game.wfrp4e.utility?.findItem?.("Immunity to Psychology", "trait").catch(() => null))?.name ?? null,
      fearless: (await game.wfrp4e.utility?.findItem?.("Fearless", "talent").catch(() => null))?.name ?? null,
      stingTried: await Promise.all(["sounds/combat/epic-start-3hit.ogg", "sounds/drums.wav", "sounds/combat/mc-start-battle.ogg", "sounds/combat/epic-start-horn.ogg"].map(async (s) => [s, await exists(s)])),
      jb2a: D.map((p) => [p.file, !!globalThis.Sequencer?.Database?.entryExists?.(p.file)]), core };
  }, { pc: C.id, troll: M.troll.uuid }, 120000);
  info(`1. probe: ${j(probe)}`);
  check(!!probe.fearItem && probe.fearItem.type === "extendedTest" && probe.setupExtendedTest, `1. the system (${probe.system}) has its Fear item and setupExtendedTest`, probe.fearItem);
  check(probe.trollFacts?.fear === 2 && probe.trollFacts?.side === -1, "1. a Fear trait and its rating are read from a sheet", probe.trollFacts);
  check(probe.jb2a.every(([, ok]) => ok), "1. the Terror effect's two JB2A names are in Sequencer's database", probe.jb2a);
  check(probe.stingTried.some(([, ok]) => ok), "1. a sting file of Foundry's own is on this PC", probe.stingTried);

  if (!C.player) throw new Error("the sandbox copy has no player login");
  await openPlayer(C.player);
  info(`${C.player} is in the game from a headless Edge`);
  const left = await goldButtons();                                         // what the sandbox DM asked for in an earlier test is not this one's
  await inPlayer((left) => { window.__left = left; return true; }, left);
  if (left.length) info(`buttons left from before: ${j(left)}`);
  check((await pv("globalThis.MalusPsych?.build ?? null")) === BUILD, `0. the player's window runs ${BUILD}`);
  const dm0 = await dmState();

  // ---------- 2, 14. "> Do: fear 2, <troll>" ----------
  await show([M.troll.id]);
  let t0 = Date.now();
  let said = String((await bridge("/do", { mode: "tutorial", lines: [`> Do: fear 2, ${M.troll.name}`] }))?.results?.[0]?.result);
  info(`2. the line's answer: ${said}`);
  check(new RegExp(`^ok: Fear 2, ${rx(M.troll.name)}: .*${rx(C.token)} tests? Cool`).test(said), "2. the DM's line names the copy as tested", said);
  let dl = await waitFor(async () => { const d = await dialogs(); return d.length ? d : null; }, 20000);
  check(dl?.length === 1, "2. the Fear's Cool Test opened in the copy's player's window", dl);
  let sh = await sheet(C.uuid);
  check(sh.fears.length === 1 && sh.fears[0].name === M.troll.name && sh.fears[0].target === 2, "2. the copy has the system's Fear with the troll's name, to 2 SL", sh);
  check((await myOwed()).length === 1, "2. one test is owed", await myOwed());
  let gold = await waitFor(async () => { const b = await goldButtons(); return b.length ? b : null; }, 8000);
  check(gold?.length === 1, `2. the player has one gold button: ${j(gold)}`, gold);
  let warn = await lastTable();
  check(!!warn && warn.at >= t0 - 1000 && new RegExp(`${rx(M.troll.name)} causes Fear 2: an Extended Cool Test to 2 SL`, "i").test(warn.text), `14. the warning stands in chat: ${warn?.text}`, warn);
  check(!!warn && !!dl?.[0] && warn.at <= dl[0].opened, "14. and it was posted before the test window was seen open", { warn, dl });
  check(M.friend && (await sheet(M.friend.uuid)).fears.length === 0, "2. a hidden friendly token was not tested", await sheet(M.friend.uuid));

  // ---------- 5 (for a Fear), 3. closed unrolled, then rolled ----------
  await closeDialogs(); await sleep(2000);
  check((await myOwed()).length === 1 && (await sheet(C.uuid)).fears.length === 1, "5. closed unrolled: no error, still owed, the Fear stays", await myOwed());
  info(`the gold button: ${await pressGold()}`);
  await waitFor(async () => ((await dialogs()).length ? true : null), 15000);
  info(`3. rolled: ${await rollDialog()}`);
  check((await waitFor(async () => ((await myOwed()).length === 0 ? "gone" : null), 20000)) === "gone", "3. rolled by the player: no longer owed", await myOwed());
  await waitFor(async () => ((await dmLines()).some((l) => /overcame the Fear of|is afraid of/.test(l)) ? true : null), 15000);
  sh = await sheet(C.uuid);
  let lines = await dmLines();
  const fearLine = lines.find((l) => /overcame the Fear of|is afraid of/.test(l));
  info(`3. the DM's line: ${fearLine ?? "none"}; the sheet: ${j(sh.fears)}`);
  check(sh.fears.length === 0 ? /overcame the Fear of/.test(fearLine ?? "") : /is afraid of .* SL\)/.test(fearLine ?? ""), "3. the line says what the sheet shows (overcome at once, or afraid with its SL)", { fearLine, sh });
  if (sh.fears.length === 0) check((await ask("memory")).overcame?.[C.uuid.replace(/\./g, "-")]?.length === 1, "3. overcome: remembered for the encounter", await ask("memory"));
  // whatever the dice did: what is kept of a Fear overcome comes back out of Foundry's flag (a dot in its key is lost there)
  const kept = await inPage(async ({ id }) => {
    const P = MalusPsych, hub = window.__ft.hub(), t = hub.tokens.find((x) => x.actorId === id), was = hub.getFlag("world", "malusPsych") ?? null;
    await hub.setFlag("world", "malusPsych", P.engine.remember(P.memoryOf(hub), { overcame: { who: t.actor.uuid, kind: "actor:zz" } }));
    const got = P.facts(t).overcame;
    await hub.unsetFlag("world", "malusPsych");
    if (was) await hub.setFlag("world", "malusPsych", was);
    return { uuid: t.actor.uuid, got };
  }, { id: C.id });
  check(kept.got.includes("actor:zz"), "3. a Fear overcome is read back from the map's memory", kept);

  // ---------- 10. the -1 SL against the feared kind ----------
  await clean();
  await inPage(async ({ uuid, troll }) => { await MalusPsych.startFear(fromUuidSync(uuid), { rating: 9, sourceName: troll.name, sourceKind: `actor:${troll.actor}`, sceneId: window.__ft.hub().id }); return true; }, { uuid: FO.uuid, troll: M.troll });
  const sl = await inPage(async ({ uuid, troll, troll2 }) => {
    const hub = window.__ft.hub(), a = fromUuidSync(uuid);
    const w = a.itemTypes.weapon.find((x) => x.system?.isMelee) ?? a.itemTypes.weapon[0] ?? a.itemTypes.trait.find((x) => /weapon/i.test(x.name));
    const fix = (id) => MalusPsych.slFix(a, hub.tokens.get(id));
    const tryOn = async (id) => {
      const td = hub.tokens.get(id);
      const ctx = { skipDialog: true, targets: [td.object ?? { actor: td.actor, document: td, id: td.id, name: td.name }], fields: { rollMode: "gmroll" } };
      const test = w.type === "trait" ? await a.setupTrait(w, MalusPsych.withFear(a, ctx)) : await a.setupWeapon(w, ctx);
      return { slBonus: Number(test?.preData?.slBonus ?? test?.data?.preData?.slBonus ?? NaN), keys: Object.keys(test?.preData ?? {}).filter((k) => /sl/i.test(k)) };
    };
    return { fears: MalusPsych.fearsOf(a), named: { fix: fix(troll.id), test: await tryOn(troll.id) }, other: { fix: fix(troll2.id), test: await tryOn(troll2.id) }, weapon: w?.name };
  }, { uuid: FO.uuid, troll: M.troll, troll2: M.troll2 }, 60000);
  info(`10. ${FO.name} afraid of ${M.troll.name}, attack set up with no dialog: ${j(sl)}`);
  check(sl.named.test.slBonus === -1, `10. against the token its Fear names: -1 SL once (the system's own: ${sl.named.fix.sl === 0 ? "yes" : "no, ours"})`, sl.named);
  check(sl.other.test.slBonus === -1, "10. against another token of the same kind: -1 SL once (ours, the system reads only the name)", sl.other);
  await inPage(async () => { for (const m of game.messages.contents.slice(-6)) if (m.flags?.wfrp4e || m.type === "test") { /* the two set-up tests were never rolled: no card */ } return true; });

  // ---------- 4, 18. a Terror by the DM's line, on the copy (the player's roll) ----------
  await clean();
  await show([M.horror.id]);
  await ask("reset"); await askT("quiet", true);
  t0 = Date.now();
  const tokBefore = await copyTok();
  said = String((await bridge("/do", { mode: "tutorial", lines: [`> Do: terror 3, ${M.horror.name}, on ${C.token}`] }))?.results?.[0]?.result);
  info(`4. the line's answer: ${said}`);
  check(new RegExp(`^ok: Terror 3, ${rx(M.horror.name)}: ${rx(C.token)} tests Cool`).test(said), "4. the DM's line: the copy tests Cool", said);
  dl = await waitFor(async () => { const d = await dialogs(); return d.length ? d : null; }, 20000);
  warn = await lastTable();
  check(!!warn && warn.at >= t0 - 1000 && /causes Terror 3: one Cool Test\. A fail is Broken 3, more for each SL below 0\. Then Fear 3\./.test(warn.text), `14. the Terror's warning: ${warn?.text}`, warn);
  check((await sheet(C.uuid)).fears.length === 0, "4. no Fear yet: the Terror's test comes first", await sheet(C.uuid));
  let fx = await ask("fx");
  info(`19, 20. effects: ${j(fx)}`);
  const since = fx.plays.filter((r) => Number(r.at) >= t0 - 1000);   // the window keeps earlier runs' plays too
  check(since.filter((r) => r.kind === "terror" && !r.skipped).length === 1, "19. one Terror effect was sent for the creature's token", since);
  check(since.filter((r) => r.kind === "sting" && !r.skipped).length === 1, `20. one sting was sent (${SOUND ? "played" : "muted for the test: its record only"})`, since);
  // 5. closed unrolled
  await closeDialogs(); await sleep(2000);
  sh = await sheet(C.uuid);
  check((await myOwed()).length === 1 && sh.fears.length === 0 && sh.broken === 0, "5. the Terror's window closed unrolled: still owed, nothing applied", { owed: await myOwed(), sh });
  info(`the gold button: ${await pressGold()}`);
  await waitFor(async () => ((await dialogs()).length ? true : null), 15000);
  info(`4. rolled: ${await rollDialog()}`);
  await waitFor(async () => ((await dmLines()).some((l) => /Then Fear 3/.test(l)) ? true : null), 25000);
  await sleep(2500);
  lines = await dmLines();
  const terrorLine = lines.find((l) => /Then Fear 3/.test(l)) ?? "";
  sh = await sheet(C.uuid);
  info(`4. the DM's line: ${terrorLine}; the sheet: ${j(sh)}`);
  const held = /held against the Terror: no Broken/.test(terrorLine);
  check(held ? sh.broken === 0 : sh.broken >= 3, held ? "4. a pass: no Broken" : `4. a fail: Broken ${sh.broken} (the rating 3 plus the SL below 0)`, sh);
  check(sh.fears.length === 1 && sh.fears[0].name === M.horror.name && sh.fears[0].target === 3, "4. then the Fear 3 with the creature's name, pass or fail", sh);
  check((await waitFor(async () => { const d = await dialogs(); return d.length ? d : null; }, 15000))?.length === 1, "4. and that Fear's own Cool Test is open for the player", await dialogs());
  if (!held) check(new RegExp(`${rx(C.token)}: Broken ${sh.broken}\\. .*getting away.*${rx(C.player)}`).test(terrorLine), "18. the Broken line states the limit and names the copy's player", terrorLine);
  else info("18. the copy passed its Terror test: the Broken limit line is checked on the NPC below");
  const tokAfter = await copyTok();
  check(tokAfter.x === tokBefore.x && tokAfter.y === tokBefore.y, "18. the copy's token has not moved", { tokBefore, tokAfter });
  await closeDialogs();

  // ---------- 6. an NPC victim, forced ----------
  await clean(); await ask("reset"); await askT("quiet", true);
  await ask("forced", [{ roll: 99 }]);
  said = String(await ask("line", { op: "start", kind: "terror", rating: 2, source: M.horror.name, on: [FO.name] }));
  info(`6. ${said}`);
  sh = await sheet(FO.uuid);
  check(/^ok: Terror 2/.test(said) && sh.broken >= 2 && sh.fears.length <= 1, `6. the NPC's test was rolled in the open (forced 99): Broken ${sh.broken}, then its Fear`, { said, sh });
  check(new RegExp(`${rx(FO.name)}: Broken ${sh.broken}\\.`).test(said), "6, 18. the answer states the NPC's Broken and its limit", said);
  check((await askT("state")).owed.filter((e) => e.name?.startsWith?.(FO.name)).length === 0, "6. nothing is owed for an NPC, no window left", (await askT("state")).owed);
  await ask("forced", []);

  // ---------- 17a. hold and free ----------
  await clean(); await ask("reset"); await askT("quiet", true);
  said = String((await bridge("/do", { mode: "tutorial", lines: [`> Do: fear hold, ${M.horror.name}`] }))?.results?.[0]?.result);
  check(/held: code starts no Fear or Terror from it/.test(said), `17. > Do: fear hold -> ${said}`, said);

  // ---------- 7, 8, 9, 16, 17, 21. a fight's start ----------
  await show([M.troll2.id, M.champion.id, M.friend.id, M.bystander.id]);   // the Horror is shown but held; all the rest stand in the open
  await inPage(async ({ id }) => { await window.__ft.hub().tokens.get(id).update({ hidden: true }); return true; }, M.troll2);   // the second Troll joins later
  await ask("forced", [{ roll: 99 }, { roll: 99 }, { roll: 99 }, { roll: 99 }, { roll: 99 }, { roll: 99 }]);
  t0 = Date.now();
  const note = String(await ask("combat", "start zz Psych, Test Bandit"));
  combatOn = true;
  info(`7. ${note.split("[Turn sheets")[0]}`);
  const part = note.includes("Fear and Terror, started by code:") ? note.slice(note.indexOf("Fear and Terror, started by code:")).split("[Turn sheets")[0] : "";
  check(!!part, "7. the Combat started message has the Fear and Terror part", note.slice(0, 600));
  check((await whispers(t0)) === 0, "7. the system's own Fear & Terror whisper was dropped", await whispers(t0));
  check(new RegExp(`Fear 2, ${rx(M.troll.name)}: [^.]*${rx(C.token)} tests Cool`).test(part), "7. the Troll's Fear 2: the copy tests", part);
  check(new RegExp(`Fear 2, ${rx(M.troll.name)}: [^.]*${rx(M.friend.name)}`).test(part), "16. the friendly NPC beside the copies is tested with them, in the open", part);
  check(!new RegExp(`Fear 3, ${rx(M.bystander.name)}`).test(part) && !new RegExp(`${rx(M.bystander.name)} (?:tests|broke|held|is afraid|overcame)`).test(part), "8, 16. the neutral token starts nothing and is not tested", part);
  check(new RegExp(`Fear 1, ${rx(M.champion.name)}: [^.]*(?:${rx(FO.name)}|${rx(M.troll.name)})`).test(part), "21. the foes in the tracker test against the party's side's Fear", part);
  check(!part.includes(`Terror 3, ${M.horror.name}`) && !(await tableLines()).some((l) => /causes Terror 3/.test(l)), "17. the held Terror token: no warning and no start from it (it still tests against others' Fear)", part);
  sh = await sheet(C.uuid);
  check(sh.fears.length === 1 && sh.fears[0].name === M.troll.name, "7. the copy was started once", sh);
  await closeDialogs().catch(() => 0);
  // 8. the second Troll of the same actor joins
  await show([M.troll2.id]);
  await sleep(4000);                                   // a token shown starts by itself
  const add = String(await ask("combat", `add ${M.troll2.name}`));
  info(`8. ${add}`);
  sh = await sheet(C.uuid);
  check(sh.fears.length === 1, "8. a second creature of the same actor: no second Fear on the copy", sh);
  // 17. the held Horror is freed by the DM's line
  await ask("reset"); await askT("quiet", true);
  said = String(await ask("line", { op: "start", kind: "terror", rating: 3, source: M.horror.name, on: [M.friend.name] }));
  check(/^ok: Terror 3/.test(said) && !(await inPage(({ id }) => !!window.__ft.hub().tokens.get(id).getFlag("world", "malusFearHold"), M.horror)), `17. the DM's line starts it and lifts the hold: ${said}`, said);
  // 17. a hidden one
  await inPage(async ({ id }) => { await window.__ft.hub().tokens.get(id).update({ hidden: true }); return true; }, M.troll2);
  said = String(await ask("line", { op: "start", kind: "fear", rating: 2, source: M.troll2.name }));
  check(/^refused: .* is hidden from the players/.test(said), `17. a hidden token is refused: ${said}`, said);
  await show([M.troll2.id]);

  // ---------- 11. the source's Move nearer ----------
  await ask("reset"); await askT("quiet", true);
  sh = await sheet(C.uuid);
  if (!sh.fears.some((f) => f.kind === `actor:${M.troll.actor}`)) info("11. the copy overcame its Fear of the Troll at the start: the move check uses the friendly NPC");
  const mv = await inPage(async ({ troll, copy }) => {
    const hub = window.__ft.hub(), t = hub.tokens.get(troll.id), c = hub.tokens.find((x) => x.actorId === copy.id), gs = hub.grid.size;
    const from = { x: t.x, y: t.y, w: gs, h: gs };
    const dx = Math.sign(c.x - t.x) * gs, dy = Math.sign(c.y - t.y) * gs;
    await window.__ft.place(t, t.x + dx, t.y + dy);
    return { from, to: { x: hub.tokens.get(t.id).x, y: hub.tokens.get(t.id).y } };
  }, { troll: M.troll, copy: C });
  await sleep(6000);                                   // the walk's end is 1.5 s after the last step
  lines = await dmLines();
  const near = lines.filter((l) => /came closer to/.test(l));
  info(`11. the Troll stepped nearer (${j(mv)}): ${j(near)}`);
  check(near.length >= 1, "11. the source ended nearer to someone afraid of it: a Challenging Cool Test for each (owed for a PC, rolled for an NPC)", lines);

  // ---------- 12. the afraid copy's token dragged nearer ----------
  sh = await sheet(C.uuid);
  if (sh.fears.some((f) => f.kind === `actor:${M.troll.actor}`)) {
    await closeDialogs().catch(() => 0); await ask("reset"); await askT("quiet", true);
    const drag = await inPlayer(async ({ id, troll }) => {
      // the way a practice player walks (practice.js): a snapped square, no wall between, the document's own move
      const t = canvas.scene.tokens.find((x) => x.actorId === id), o = canvas.scene.tokens.get(troll), gs = canvas.scene.grid.size;
      const snap = (c) => { try { return canvas.grid.getSnappedPoint(c, { mode: CONST.GRID_SNAPPING_MODES.TOP_LEFT_CORNER }); } catch { return c; } };
      const was = { x: t.x, y: t.y }, base = snap(was);
      // a free neighbouring square that is nearer to the Troll (a taken one is refused: token stacking, #106)
      const taken = (x, y) => canvas.scene.tokens.some((k) => k.id !== t.id && k.x < x + gs && k.x + (k.width ?? 1) * gs > x && k.y < y + gs && k.y + (k.height ?? 1) * gs > y);
      const walled = (x, y) => { try { return !!t.object?.checkCollision({ x: x + gs / 2, y: y + gs / 2 }, { type: "move", mode: "any" }); } catch { return false; } };
      // centre to centre, as psych-engine's nearer() measures (the Troll may be larger than a square)
      const oc = { x: o.x + (o.width ?? 1) * gs / 2, y: o.y + (o.height ?? 1) * gs / 2 };
      const d = (x, y) => Math.hypot(oc.x - (x + gs / 2), oc.y - (y + gs / 2));
      // the hub's walls may stand beside the copy: any square within four, the shortest walk first
      const all = [];
      for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (a || b) all.push(snap({ x: base.x + a * gs, y: base.y + b * gs }));
      const walk = (q) => Math.hypot(q.x - was.x, q.y - was.y);
      const spots = all.filter((q) => d(q.x, q.y) < d(was.x, was.y) - 20 && !taken(q.x, q.y) && !walled(q.x, q.y)).sort((a, b) => walk(a) - walk(b));
      if (!spots.length) return { error: "no free square nearer to the Troll beside the copy", was, troll: { x: o.x, y: o.y }, all: all.filter((q) => d(q.x, q.y) < d(was.x, was.y) - 20).map((q) => ({ ...q, taken: taken(q.x, q.y), walled: walled(q.x, q.y) })) };
      const { x, y } = spots[0];
      let how = "move", err = null;
      try {
        if (typeof t.move === "function") await t.move({ x, y });
        else { how = "update"; await t.update({ x, y }); }
      } catch (e) { err = String(e?.message ?? e); }
      await new Promise((r) => setTimeout(r, 2500));
      const refused = globalThis.MalusStack?.refused?.().at(-1) ?? null;
      return { x, y, was, how, err, after: { x: t.x, y: t.y }, troll: { x: o.x, y: o.y }, owner: t.isOwner, refused: refused && Date.now() - refused.at < 6000 ? refused : null };
    }, { id: C.id, troll: M.troll.id });
    await sleep(6000);
    lines = await dmLines();
    const close = lines.find((l) => /moved closer to/.test(l));
    info(`12. the player moved the copy's token to ${j(drag)}: ${close ?? "no line"}`);
    const tlog = (await ask("state")).log.slice(-12).map((l) => l.what);
    check(/the Challenging Cool Test is open for/.test(close ?? ""), "12. the Cool Test opened and the DM was told", lines);
    const now = await copyTok();
    info(`12. the table's window's log: ${j(tlog)}`);
    const ended = tlog.filter((l) => /ended a move: from/.test(l)).at(-1) ?? "";
    check(ended.includes(`from ${Math.round(drag.was?.x)},${Math.round(drag.was?.y)} to ${Math.round(drag.x)},${Math.round(drag.y)}`), "12. the table's window saw the move as it was made (not one move behind)", ended);
    check(Math.abs(now.x - drag.x) <= 2 && Math.abs(now.y - drag.y) <= 2, "12. the token stays where the player put it", { drag, now });
    // back to where it stood, by the GM's hand (away from the Troll: no test)
    if (drag.was) await inPage(async ({ id, was }) => { const t = window.__ft.hub().tokens.find((x) => x.actorId === id); await window.__ft.place(t, was.x, was.y); return true; }, { id: C.id, was: drag.was }).catch(() => 0);
    await sleep(2500);
    await closeDialogs().catch(() => 0);
  } else info("12. the copy is not afraid of the Troll now (it overcame the Fear with its own dice): the drag check was not made this run");

  // ---------- 13, 15. the helper's facts ----------
  const status = await helper({ action: "status" });
  check(new RegExp(`${rx(M.troll.name)}[^\\n]*Causes Fear 2 \\(trait\\)`).test(status), "15. status carries what a creature causes", status.split("\n").filter((l) => /zz Psych/.test(l)).join(" | "));
  info(`13. status's lines for the copies: ${status.split("\n").filter((l) => l.includes("Psychology:")).join(" | ") || "no copy has a Psychology trait on its sheet"}`);
  check(!new RegExp(`${rx(M.champion.name)}[^\\n]*Causes`).test(status), "15. a friendly creature's line carries none", status.split("\n").filter((l) => /Champion/.test(l)).join(" | "));
  const causes = await ask("causes");
  info(`15. causes on the hub: ${j(causes)}`);

  // ---------- 9. immune, and away ----------
  await ask("combat", "end"); combatOn = false;
  await clean(); await ask("reset"); await askT("quiet", true);
  await inPage(async ({ uuid }) => { await fromUuidSync(uuid).createEmbeddedDocuments("Item", [{ name: "Immunity to Psychology", type: "trait", system: {} }]); return true; }, M.friend);
  said = String(await ask("line", { op: "start", kind: "fear", rating: 2, source: M.troll.name, on: [M.friend.name] }));
  check(/is immune \(Immunity to Psychology\)|Immunity to Psychology/.test(said) && (await sheet(M.friend.uuid)).fears.length === 0, `9. Immunity to Psychology is skipped: ${said}`, said);
  await closePlayer();
  info("9. the headless player browser is closed");
  await waitFor(async () => ((await ev(`!game.users.getName(${JSON.stringify(C.player)})?.active`)) ? true : null), 20000);
  const A = await inPage(() => { const hub = window.__ft.hub(); const t = hub.tokens.find((x) => x.actor?.type === "character" && x.actor.hasPlayerOwner && MalusTests.playerAway(x.actor));
    return t ? { id: t.id, name: t.name, uuid: t.actor.uuid, hidden: t.hidden } : null; });
  if (!A) info("9. every sandbox copy on the hub is played from a window that is in: the away check was not made");
  else {
    if (A.hidden) await show([A.id]);
    said = String(await ask("line", { op: "start", kind: "fear", rating: 2, source: M.troll.name, on: [A.name] }));
    check(new RegExp(`${rx(A.name)} not tested \\(no player of theirs in the game\\)`).test(said) && (await sheet(A.uuid)).fears.length === 0, `9. a copy whose player is away is named, not tested: ${said}`, said);
    if (A.hidden) await show([A.id], true);
  }
  const dm1 = await dmState();
  check(!dm1.busy && dm1.count === dm0.count, "none of this gave the sandbox DM a turn (its lines stayed in the table's window)", { dm0, dm1 });
} catch (e) {
  fail("the test ran to its end", String(e?.stack ?? e?.message ?? e));
} finally {
  if (child) { await closePlayer(); info("the headless player browser is closed"); }
  if (combatOn) await ask("combat", "end").catch(() => {});
  await ask("forced", []).catch(() => {});
  await clean().catch(() => {});
  const binned = await inPage(async () => {
    const out = [], BIN = "Build bin", at = new Date().toISOString().slice(0, 10), hub = window.__ft.hub();
    const ids = hub.tokens.filter((t) => game.actors.get(t.actorId)?.getFlag("world", "psychTest")).map((t) => t.id);
    if (ids.length) await hub.deleteEmbeddedDocuments("Token", ids);
    const folder = game.folders.find((f) => f.type === "Actor" && f.name === BIN) ?? await Folder.create({ name: BIN, type: "Actor" });
    for (const a of game.actors.filter((x) => x.getFlag("world", "psychTest") && !x.getFlag("world", "buildBin"))) {
      await a.update({ name: `(bin) ${a.name}`, folder: folder.id, ownership: { default: 0 }, "flags.world.buildBin": { name: a.name, folder: a.folder?.id ?? null, by: "psychology test", at } });
      out.push(a.name);
    }
    return { tokens: ids.length, actors: out };
  }).catch((e) => String(e?.message ?? e));
  info(`this test's tokens taken off the hub and its actors binned: ${j(binned)}`);
  await ask("quiet", false).catch(() => {}); await ask("mute", false).catch(() => {});
  await askT("quiet", false).catch(() => {});
  await ev("(MalusPsych.quiet = false, MalusTests.quiet = false, MalusTests.forced = [], globalThis.MalusRoundEnd && (MalusRoundEnd.quiet = false), true)").catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
}

// ---------- 22. nothing reached the campaign ----------
const after = await campaign();
check(j(after) === j(before), "22. the campaign's PCs are as they were (Wounds, Advantage, items)", { before, after });
const owedAfter = (await askT("state").catch(() => ({ owed: null }))).owed;
check(j(owedAfter?.map((e) => e.id)) === j(owedBefore.map((e) => e.id)), "22. the owed list is as it was before the test", owedAfter);
finish();
