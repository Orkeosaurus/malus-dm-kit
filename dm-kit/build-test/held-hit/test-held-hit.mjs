// A held hit lands once, and a code-made card is never a player's whisper (issue #103, brief
// project-files/briefs/held-hit-and-fortune-card.md, "How to check it worked", checks 0 to 6): the real test in Foundry,
// for the PC step. Run from the clone's top folder with no player in the game, after the push is in, the bridge restarted
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and every GM window reloaded (reload-gm.mjs --if-stale):
//   node dm-kit/build-test/held-hit/test-held-hit.mjs            all checks, then the sandbox reset
//   node dm-kit/build-test/held-hit/test-held-hit.mjs --keep     the same, without the reset at the end
//   node dm-kit/build-test/held-hit/test-held-hit.mjs --only 0,4 only those checks (the set-up always runs)
// Needs: Foundry up with the Malus world and the test sandbox, the hidden Claude login (Edge, CDP 9333), the DM bridge,
// and the sandbox copy's player login without a password (a brand-new headless Edge logs that player in, as
// ../spend-reminders/ does: the "player's window").
// What it does, in the sandbox only: the fight set-up of ../fight-engine (the hub, one player's sandbox copy, a "Test
// Bandit"), the copy's Fortune and Wounds set for the test and put back after. Checks 1, 2 and 4 keep the engine's line
// on (NOT quiet), so they cost a few sandbox DM turns; 3, 5 and 6 run quiet. Check 5 deletes the Bandit's token and then
// the copy's token on the hub (made again by the set-up; the reset puts the hub back as it was). Check 6 switches "Code
// resolves attacks in a fight" off for one attack and back on. It ends its held hits before anything is deleted.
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
const ONLY = argv.includes("--only") ? new Set(String(argv[argv.indexOf("--only") + 1] ?? "").split(",").map(Number)) : null;
const want = (n) => !ONLY || ONLY.has(n);
const BRIDGE = "http://127.0.0.1:30777";
const MODE = "tutorial";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9341;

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
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-held-hit-test-"));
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

try {
  // ---------- 0. how the installed system posts the Fortune card ----------
  if (want(0)) {
    const uf = await inPage(() => { const f = game.wfrp4e?.rolls?.TestWFRP?.prototype?.useFortune?.toString() ?? "";
      return { found: !!f, gmroll: /chatDataSetup\([^)]*["']gmroll["']\)/.test(f), version: game.system.version }; });
    info(`0. WFRP4e ${uf.version}: useFortune ${uf.found ? (uf.gmroll ? "always posts its card as \"gmroll\" (a whisper to the GMs)" : "does NOT force gmroll") : "not found"}`);
    check(uf.found && uf.gmroll, "0. the Fortune card is always a whisper to the GMs, so B3 (the public door) is not built", uf);
  }

  if (!C.player) throw new Error("the sandbox copy has no player login");
  await openPlayer(C.player);
  info(`${C.player} is in the game from a headless Edge`);
  await inPlayer(async () => { await game.settings.set("malus-narrator", "optionsLevel", "all"); return true; });

  // ---------- 1. Give me a moment, a line typed to the DM: the hold line, no Apply Damage, no > Damage:, one drop ----------
  if (want(1)) {
    await quiet(false);
    await fullish();
    await post("/digest", { mode: MODE, clear: true });
    const h = await heldHit("1.");
    if (h) {
      info(`1. ${await offerRun(/^Give me a moment$/)}`);
      await sleep(2500);
      const dg = await peek();
      check(/A hit on .+ waits on .+ \(they asked for a moment; up to 2 minutes\)/.test(dg), "1. the next digest has the hold line (a moment)", dg);
      check(!/Apply Damage/i.test(dg), "1. and no \"Apply Damage\" card", dg);
      const n0 = (await history()).count, t1 = Date.now();
      await inPlayer(() => ui.chat.processMessage("Is it a bad one? I can't tell from here."));
      const replies = await repliesAfter(n0);
      check(replies.length >= 1, "1. the DM answered the line typed inside the wait", replies.length);
      const prompt = dmPromptsSince(t1 - 2000).find((p) => /Is it a bad one/.test(p.text));
      if (prompt) {
        check(/A hit on .+ waits on/.test(prompt.text) && !/Apply Damage/i.test(prompt.text), "1. that turn's prompt had the hold line and no Apply Damage", prompt.text.slice(0, 1500));
      } else info("1. that turn's prompt was not found in the DM's transcripts (the digest above was what it carried)");
      check(!replies.some((r) => /^\s*>\s*\**Damage\s*:/im.test(r.text)), "1. its reply has no \"> Damage:\" line", replies.map((r) => r.text));
      const before = await woundsNow(), since = Date.now();
      info(`1. ${await offerRun(/take it now/)}`);
      const s = await landed(h.hid);
      check(s === "applied", "1. the hit landed", s);
      await sleep(20000);                                  // the DM's turn for the engine's line, and any line of its own
      const wl = woundsLine((await engine()).lines, since - 1000), now = await woundsNow();
      check(!!wl && wl.from === before && now === wl.to && now < before, `1. Wounds dropped once, by the engine's number (${before} -> ${now}; the line: ${wl?.from} -> ${wl?.to})`, wl?.text);
    }
  }

  // ---------- 2. +1 SL inside the wait: one drop, by the damage after the spend ----------
  if (want(2)) {
    await quiet(false);
    await fullish();
    const t0 = Date.now() - 500;
    const h = await heldHit("2.");
    if (h) {
      const note = await lastNote(t0, 15000);
      const sli = note?.buttons?.findIndex((b) => /\+1 SL/.test(b)) ?? -1;
      if (sli < 0) fail("2. the held hit's note has a +1 SL button", note);
      else {
        const before = await woundsNow(), since = Date.now();
        info(`2. +1 SL: ${await press(note.id, sli)}`);
        await sleep(5000);
        info(`2. ${await offerRun(/take it now/)}`);
        const s = await landed(h.hid);
        check(s === "applied" || s === "miss", `2. the hit was settled once (${s})`, s);
        await sleep(15000);
        const wl = woundsLine((await engine()).lines, since - 1000), now = await woundsNow();
        if (s === "applied") check(!!wl && now === wl.to && wl.from === before, `2. Wounds dropped once, by the damage after the spend (${before} -> ${now})`, wl?.text);
        else check(now === before, "2. the spend turned the hit aside: no Wounds lost", now);
      }
    }
  }

  // ---------- 3. the guard on > Damage:, by the engine's test route ----------
  if (want(3)) {
    await quiet(true);
    await fullish();
    const h = await heldHit("3.");
    if (h) {
      const line = `> Damage: ${C.token}, 5, body`;
      const w0 = await woundsNow(), since = Date.now();
      await ev(`MalusFight.damage(${JSON.stringify(line)}, "${MODE}")`, 30000);
      const l1 = ((await engine()).lines ?? []).filter((x) => x.at >= since).map((x) => x.text);
      check((await woundsNow()) === w0 && l1.some((t) => /did nothing: the hit on .+ was held for its player/.test(t)),
        "3. a > Damage: line while the hit waits changes no Wounds and gives the refusal", l1);
      const began = Date.now();                            // a reply that began before the hit landed
      await offerRun(/take it now/);
      check((await landed(h.hid)) === "applied", "3. the held hit landed by code");
      await sleep(2000);
      const w1 = await woundsNow(), s2 = Date.now();
      await ev(`MalusFight.damage(${JSON.stringify(line)}, "${MODE}", ${began})`, 30000);
      const l2 = ((await engine()).lines ?? []).filter((x) => x.at >= s2).map((x) => x.text);
      check((await woundsNow()) === w1 && l2.some((t) => /was held for its player/.test(t)), "3. the same line in a reply that began before the hit landed is refused", l2);
      const s3 = Date.now();
      await ev(`MalusFight.damage(${JSON.stringify(`> Damage: ${C.token}, fall of 2 yards`)}, "${MODE}", ${began})`, 30000);
      const l3 = ((await engine()).lines ?? []).filter((x) => x.at >= s3).map((x) => x.text);
      check(l3.length && !l3.some((t) => /was held for its player/.test(t)), "3. a fall line is not refused", l3);
      const w3 = await woundsNow(), s4 = Date.now();
      await ev(`MalusFight.damage(${JSON.stringify(line)}, "${MODE}", ${Date.now()})`, 30000);
      await sleep(2000);
      const l4 = ((await engine()).lines ?? []).filter((x) => x.at >= s4).map((x) => x.text);
      check(!l4.some((t) => /was held for its player/.test(t)) && (await woundsNow()) <= w3, "3. the line in a later turn is applied", { l4, w3, now: await woundsNow() });
    }
  }

  // ---------- 4. the Fortune card: no whisper turn, a digest line; a typed whisper and the Private button still turns ----------
  if (want(4)) {
    await quiet(false);
    await fullish();
    await post("/digest", { mode: MODE, clear: true });
    const n0 = (await history()).count, t0 = Date.now() - 500;
    await failTest();
    const note = await lastNote(t0, 10000);
    const ri = note?.buttons?.indexOf("Reroll") ?? -1;
    if (ri < 0) fail("4. a failed test's note has Reroll", note);
    else {
      info(`4. Reroll: ${await press(note.id, ri)}`);
      await sleep(20000);
      const card = await inPage((t0) => game.messages.filter((m) => Number(m.timestamp) >= t0 && /Fortune/i.test(m.content ?? "") && m.whisper?.length)
        .map((m) => ({ by: m.flags?.["malus-narrator"]?.by ?? null, author: m.author?.name, text: m.content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() })), t0);
      info(`4. the Fortune card(s): ${JSON.stringify(card)}`);
      check(card.length >= 1 && card.every((c) => c.by === "code"), "4. the system's Fortune card is marked made by code", card);
      // the failed test and its reroll each give the DM a roll turn, as every roll does; the card gives none of its own,
      // and rides on the next prompt (the reroll's, or a later one) as a digest line
      const ps = dmPromptsSince(t0);
      check(!ps.some((p) => /Private whisper from .+\n[^\n]*Fortune point/i.test(p.text)), "4. the card gave no whisper turn", ps.map((p) => p.text.slice(0, 300)));
      const h = await history(n0);
      const turns = (h.history ?? []).filter((e) => e.role === "dm").length, rolls = (h.history ?? []).filter((e) => e.role === "roll").length;
      check(turns <= rolls, `4. no DM turn beyond the rolls' own (${rolls} roll(s), ${turns} DM repl${turns === 1 ? "y" : "ies"})`, (h.history ?? []).map((e) => e.role));
      const dg = await peek(), carried = ps.find((p) => /Card, GM only: .+Fortune point used .+used a Fortune point/i.test(p.text));
      check(!!carried || /Card, GM only: .+Fortune point used .+used a Fortune point/i.test(dg),
        "4. \"Card, GM only:\" with the card's words (spaced) reached the DM's prompt or waits in the digest", carried?.text.slice(0, 800) ?? dg);
      // a typed /w gm: a whisper turn, answered in a whisper block; its prompt carries the card line
      const n1 = (await history()).count, t1 = Date.now();
      await inPlayer(() => ui.chat.processMessage("/w gm Quietly: does the bandit look like he knows me?"));
      await sleep(3000);
      const typed = await inPage((t1) => game.messages.filter((m) => Number(m.timestamp) >= t1 && /knows me/.test(m.content ?? ""))
        .map((m) => m.flags?.["malus-narrator"]?.by ?? null), t1);
      check(typed.length === 1 && typed[0] === "typed", "4. the typed /w gm is marked typed", typed);
      const r1 = await repliesAfter(n1);
      const after1 = (await history(n1)).history ?? [];
      check(r1.length >= 1 || after1.some((e) => e.role === "note" && /private note/.test(e.text)), "4. the typed /w gm gets a whisper turn", after1.map((e) => [e.role, e.text?.slice(0, 80)]));
      check(after1.some((e) => e.role === "note" && /private note/.test(e.text)), "4. answered in a whisper block (the DM sent a private note)", after1.map((e) => [e.role, e.text?.slice(0, 80)]));
      const p1 = dmPromptsSince(t1 - 2000).find((p) => /knows me/.test(p.text));
      if (p1) check(/Private whisper from/.test(p1.text), "4. its prompt is a private whisper", p1.text.slice(0, 1500));
      else info("4. that turn's prompt was not found in the DM's transcripts");
      // the Private button (whisperToDM, the panel's own post)
      const n2 = (await history()).count, t2 = Date.now();
      await inPlayer(() => game.malusWhisper.toDM("Privately: I keep my hand on my knife."));
      await sleep(3000);
      const pb = await inPage((t2) => game.messages.filter((m) => Number(m.timestamp) >= t2 && /hand on my knife/.test(m.content ?? ""))
        .map((m) => m.flags?.["malus-narrator"]?.by ?? null), t2);
      check(pb.length === 1 && pb[0] === "typed", "4. the Private button's whisper is marked typed", pb);
      await repliesAfter(n2);
      const after2 = (await history(n2)).history ?? [];
      check(after2.some((e) => e.role === "note" && /private note/.test(e.text)), "4. the Private button still gives a whisper turn, answered in a whisper block", after2.map((e) => [e.role, e.text?.slice(0, 80)]));
    }
  }

  // ---------- 5. a held hit whose attacker is deleted; one whose defender is deleted ----------
  if (want(5)) {
    await quiet(true);
    await fullish();
    const h = await heldHit("5a.");
    if (h) {
      const since = Date.now();
      await inPage(async (FOE) => { const hub = window.__ft.hub(); const t = hub.tokens.find((x) => x.name === FOE); if (t) await t.delete(); return true; }, setup.foe.name);
      await offerRun(/take it now/);
      await landed(h.hid, 15000);
      await sleep(3000);
      const ls = ((await engine()).lines ?? []).filter((x) => x.at >= since).map((x) => x.text);
      const f = ls.find((t) => /could not be finished by code/.test(t));
      if (f) check(/The card said: .+ hit .+: \d+ damage to the body\./.test(f), "5. attacker gone: the line names the card's damage and location", f);
      else info(`5. attacker gone: the engine finished the hit itself (${ls.join(" / ") || "no line"})`);
    }
    setup = await setupFight();                            // the Bandit again
    if (setup.error) throw new Error(setup.error);
    C = setup.pc;
    const h2 = await heldHit("5b.");
    if (h2) {
      const since = Date.now();
      await inPage(async ({ id }) => { const hub = window.__ft.hub(); const t = hub.tokens.find((x) => x.actorId === id); if (t) await t.delete(); return true; }, C);
      const until = Number((await engine()).recs?.find((r) => r.id === h2.hid)?.until);
      await sleep(Number.isFinite(until) ? Math.max(1000, until - Date.now() + 3000) : 35000);   // the wait runs out by itself
      const st = await flagState(h2.hid);
      const ls = ((await engine()).lines ?? []).filter((x) => x.at >= since).map((x) => x.text);
      check(st === "dropped" && !ls.length, "5. defender gone: the hit is dropped with no line", { st, ls });
    }
    setup = await setupFight();                            // the copy's token again
    if (setup.error) throw new Error(setup.error);
    C = setup.pc;
  }

  // ---------- 6. the engine switched off: the attack's result card rides in the digest as before ----------
  if (want(6)) {
    await quiet(true);
    await fullish();
    await post("/digest", { mode: MODE, clear: true });
    await inPage(async () => { await game.settings.set("malus-narrator", "fightEngine", false); return true; });
    try {
      await sleep(1500);
      const aid = await inPage(async ({ foe, token }) => {
        const hub = window.__ft.hub(), ft = hub.tokens.get(foe.token), ct = hub.tokens.find((t) => t.name === token);
        const w = ft.actor.itemTypes.weapon.find((x) => x.system?.isMelee) ?? ft.actor.itemTypes.trait.find((x) => x.system?.rollable?.damage);
        // the target as the engine gives it (fight.js targetFor): no skipTargets, or the system drops it and makes no handler
        const target = ct.object ?? { actor: ct.actor, document: ct, id: ct.id, name: ct.name };
        const ctx = { skipDialog: true, targets: [target], fields: { rollMode: "publicroll" } };
        const t = w.type === "trait" ? await ft.actor.setupTrait(w, ctx) : await ft.actor.setupWeapon(w, ctx);
        t.preData.roll = 12;
        await t.roll();
        return { id: t.context?.messageId ?? t.message?.id ?? null, targets: t.context?.targets?.length ?? 0 };
      }, { foe: setup.foe, token: C.token });
      info(`6. the Bandit's attack (engine off): ${JSON.stringify(aid)}`);
      const hid = await inPlayer(async (aid) => { for (let i = 0; i < 40; i++) { const h = game.messages.find((m) => m.type === "handler" && m.system?.opposedData?.attackerMessageId === aid); if (h) return h.id; await new Promise((r) => setTimeout(r, 500)); } return null; }, aid.id);
      if (!hid) throw new Error(`check 6's attack made no Opposed Test handler (${JSON.stringify(aid)})`);
      await inPlayer(async ({ id, hid }) => {
        const a = game.actors.get(id);
        for (let i = 0; i < 30 && a.flags?.oppose?.opposeMessageId !== hid; i++) await new Promise((r) => setTimeout(r, 200));
        const t = await a.setupSkill("Dodge", { skipDialog: true });
        t.preData.roll = 94;
        await t.roll();
        return true;
      }, { id: C.id, hid });
      let rid = null;
      for (let i = 0; i < 20 && !rid; i++) { rid = await inPage((hid) => game.messages.find((m) => m.type === "opposed" && m.system?.handlerId === hid)?.id ?? null, hid); if (!rid) await sleep(500); }
      await sleep(3000);
      if (!rid) fail("6. engine off: the attack made its Opposed Result card", hid);
      else {
        // the forwarder's own rule (panel.js, A1): off, the card is not the engine's and rides as it did before this build
        const off = await ev(`MalusFight.ask("owns", { id: ${JSON.stringify(rid)} })`, 15000);
        check(off === false, "6. engine off: the forwarder does not keep the result card back", off);
        const by = await inPage((id) => game.messages.get(id)?.author?.name ?? null, rid);
        info(`6. the card's author: ${by}; the digest now: ${JSON.stringify(await peek())} (a card made by the hidden Claude login never rides, as before this build)`);
        await inPage(async () => { await game.settings.set("malus-narrator", "fightEngine", true); return true; });
        await sleep(1500);
        const on = await ev(`MalusFight.ask("owns", { id: ${JSON.stringify(rid)} })`, 15000);
        check(on === true, "6. and with the engine on, the same card is kept back", on);
      }
    } finally {
      await inPage(async () => { await game.settings.set("malus-narrator", "fightEngine", true); return true; });
      info("6. \"Code resolves attacks in a fight\" is back on");
      await post("/digest", { mode: MODE, clear: true });
    }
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
