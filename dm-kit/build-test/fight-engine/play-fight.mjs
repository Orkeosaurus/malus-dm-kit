// Fights by code (issue #32, brief project-files/briefs/fights-by-code.md, "How to check it worked", check 5): six
// turns of a sandbox fight with the DM in the loop, for the PC step. It plays one sandbox copy's player: it says
// "I attack", presses the DM's "Attack on <token>" offer the way the panel's gold button does, and when the DM sends
// the Test Bandit at the PC it rolls the PC's Dodge as from the sheet and takes the hit at once (the "take it now"
// button). The dice are not set: this is play. The engine rolls the Bandit and resolves everything; its result lines
// go to the sandbox DM, each one a DM turn.
// Run from the clone's top folder with no player in the game, the bridge restarted since the push and every GM window
// reloaded (F5):
//   node dm-kit/build-test/fight-engine/play-fight.mjs                 six DM turns, then the sandbox reset
//   node dm-kit/build-test/fight-engine/play-fight.mjs --turns 4       fewer (or more) DM turns
//   node dm-kit/build-test/fight-engine/play-fight.mjs --keep          no reset at the end
//   --baseline 2026-11-20T07:25:00Z/2026-11-20T07:50:00Z               the 2026-11-20 fight's window in the DM's own
//                                                                      transcripts (the default), for the comparison
// It costs about six sandbox DM turns on the DM's model. Checks: the DM made no wfrp4e-update-actor call (or any
// other actor write) for Wounds in the fight, wrote no "Wounds" sum of its own beside the engine's lines, the bridge
// got the engine's lines, and the requests per fight turn in usage.jsonl are fewer than a fight turn's on 2026-11-20
// (counted from that night's Claude Code transcript). The DM's replies are printed whole: read them for Rule Zero.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { F, sleep, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart } from "./fight-lib.mjs";
import { state, post, usageLines, refreshStatus, isDMProject } from "../fresh-conversation/lib.mjs";

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const TURNS = Math.max(1, Number(arg("--turns", 6)));
const KEEP = process.argv.includes("--keep");
const [B0, B1] = arg("--baseline", "2026-11-20T07:25:00Z/2026-11-20T07:50:00Z").split("/").map((x) => Date.parse(x));
const MODE = "tutorial";

let r0;
try { r0 = await refreshStatus(MODE); } catch (e) { r0 = { error: String(e?.message ?? e) }; }
if (!r0 || r0.error) { console.log("FAIL the bridge is running (Start Malus), restarted since the push", JSON.stringify(r0)); process.exit(1); }
const { prevScene } = await ready();
const before = await campaign();
const setup = await setupFight();
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const PC = setup.pc.token.replace(/\s*\(Tutorial\)$/i, "").split(/\s+/)[0];
info(`the fight: ${PC} (${setup.pc.weaponName}, played by ${setup.pc.player ?? "?"}) against ${setup.foe.name}, on ${setup.hub}; ${TURNS} DM turns`);

// ---------- the player's side ----------
const DIFF = { "very easy": "veasy", easy: "easy", average: "average", challenging: "challenging", difficult: "difficult", hard: "hard", "very hard": "vhard" };
// "> Test for <PC>: Attack on <token>, Hard (-20), +10 reason, free" -> { on, difficulty, modifier, free, charge }
function pcAttackOffer(text) {
  for (const raw of String(text ?? "").split("\n")) {
    const m = raw.trim().replace(/\*+/g, "").match(/^>\s*Test(?:\s+for\s+([^:]+?))?\s*:\s*(.+)$/i);
    if (!m || (m[1] && !new RegExp(`\\b${PC}\\b`, "i").test(m[1]))) continue;
    const [head, ...parts] = m[2].split(/\s*[,;]\s*(?![^()]*\))/);
    const at = F.attackTarget(head);
    if (!at.on || !/attack|melee|weapon|sword|axe|hammer|hand weapon/i.test(at.name)) continue;
    const o = { on: at.on, difficulty: "challenging", modifier: 0, free: false, charge: false, line: raw.trim() };
    for (let p of parts) {
      p = p.replace(/[−–]/g, "-").trim();
      const fp = F.fightPart(p);
      if (fp) { Object.assign(o, fp); continue; }
      const d = Object.keys(DIFF).sort((a, b) => b.length - a.length).find((k) => p.toLowerCase().startsWith(k));
      const mm = p.match(/^([+-]\s*\d+)\b(?!\s*S[LB]\b)/i);
      if (d) o.difficulty = DIFF[d];
      else if (mm) o.modifier += Number(mm[1].replace(/\s/g, ""));
    }
    return o;
  }
  return null;
}
const attacksOnPC = (text) => String(text ?? "").split("\n").map((l) => F.parseAttackLine(l)).filter((a) => a && new RegExp(`^${PC}\\b`, "i").test(a.target));

async function rollAttack(o) {
  return inPage(async ({ pc, o }) => {
    const C = game.actors.get(pc.id), w = C.items.get(pc.weapon);
    const prep = await MalusFight.prepare(C, w, o.on, { button: true, free: o.free, charge: o.charge });
    if (prep.why) return { error: prep.why };
    const t = await C.setupWeapon(w, { skipDialog: true, targets: prep.targets,
      fields: { difficulty: o.difficulty, modifier: o.modifier + (prep.modifier ?? 0), rollMode: "publicroll" } });
    await t.roll();
    return { aid: t.message?.id ?? t.context?.messageId, roll: t.result?.roll, target: t.result?.target, sl: t.result?.SL };
  }, { pc: setup.pc, o });
}
// the PC's player defends: Dodge from the sheet once the attack card is on them; then takes the hit at once
async function defend() {
  const d = await inPage(async ({ pc }) => {
    const C = game.actors.get(pc.id);
    let hid = null;
    for (let i = 0; i < 60; i++) {
      hid = C.flags?.oppose?.opposeMessageId;
      const h = hid ? game.messages.get(hid) : null;
      if (h?.type === "handler" && !h.system?.opposedData?.resultMessageId) break;
      hid = null;
      await window.__ft.sleep(500);
    }
    if (!hid) return { none: true };
    const t = await C.setupSkill("Dodge", { skipDialog: true });
    await t.roll();
    return { hid, roll: t.result?.roll, target: t.result?.target, sl: t.result?.SL };
  }, { pc: setup.pc }, 60000);
  if (d.none) return d;
  for (let i = 0; i < 20; i++) {
    await sleep(1000);
    const h = await inPage((hid) => { const m = game.messages.get(hid); return { state: m?.getFlag("malus-narrator", "fight")?.state ?? null }; }, d.hid);
    if (h.state === "pending") { await sleep(1500); await ev(`MalusFight.choose(${JSON.stringify(d.hid)}, "take")`); break; }
    if (h.state === "applied" || h.state === "miss") break;
  }
  return d;
}

// the next DM reply after history entry `since` (a turn the engine's line started, or one we asked for)
async function nextReply(since, ms = 6 * 60000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    await sleep(2500);
    let st;
    try { st = await state(MODE, since); } catch { continue; }
    const dm = st.history.filter((e) => e.role === "dm");
    if (dm.length && !st.busy) return { text: dm.map((e) => e.text).join("\n\n"), count: st.count, entries: st.history };
  }
  return null;
}
const say = async (text) => {
  const since = (await state(MODE)).count;
  await post("/say", { mode: MODE, kind: "player", text: `[As ${PC}${setup.pc.player ? `, played by ${setup.pc.player}` : ""}] ${text}` });
  return since;
};

// ---------- the fight ----------
const t0 = Date.now();
await sleep(1000);
let since = await say(`We are in a fight with the ${setup.foe.name} (it's on the combat tracker, right next to me). I attack it with my ${setup.pc.weaponName}.`);
const replies = [];
let attacksRolled = 0, defences = 0;
while (replies.length < TURNS) {
  const r = await nextReply(since);
  if (!r) { fail(`5. the DM answered turn ${replies.length + 1} within six minutes`); break; }
  replies.push(r.text);
  since = r.count;
  console.log(`\n----- DM turn ${replies.length} -----\n${r.text}\n`);
  if (replies.length >= TURNS) break;
  const foeDown = await inPage((foe) => (fromUuidSync(foe.uuid)?.system?.status?.wounds?.value ?? 1) === 0, setup.foe);
  if (foeDown) { info("the Bandit is down: the fight is over"); break; }
  // the Bandit's attack first (the engine rolls it from the line; the result is a turn of its own), else our attack
  if (attacksOnPC(r.text).length) {
    const d = await defend();
    if (!d.none) { defences++; info(`${PC} defended with Dodge: ${d.roll} against ${d.target} (${d.sl} SL)`); continue; }
  }
  let acted = false;
  const o = pcAttackOffer(r.text);
  if (o) {
    const a = await rollAttack(o);
    if (a.error || !a.aid) fail("5. the attack the DM offered was rolled", a);
    else { attacksRolled++; acted = true; info(`${PC} attacked ${o.on}: ${a.roll} against ${a.target} (${a.sl} SL), from "${o.line}"`); }
  }
  if (!acted) since = await say(`I attack the ${setup.foe.name} again with my ${setup.pc.weaponName}.`);
}
const t1 = Date.now();

// ---------- the checks ----------
// a. the DM's own tool calls in these turns: no write to an actor's Wounds or Conditions
function transcripts(from, to) {
  const root = path.join(os.homedir(), ".claude", "projects");
  const out = [];
  let dirs = [];
  try { dirs = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && isDMProject(d.name)); } catch { return out; }
  for (const d of dirs) {
    const dir = path.join(root, d.name);
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".jsonl"))) {
      const p = path.join(dir, f);
      try { if (fs.statSync(p).mtimeMs < from - 60000) continue; } catch { continue; }
      for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
        if (!line) continue;
        let e; try { e = JSON.parse(line); } catch { continue; }
        const t = Date.parse(e.timestamp ?? "");
        if (!(t >= from && t <= to)) continue;
        out.push({ ...e, _t: t, _file: f });
      }
    }
  }
  return out.sort((a, b) => a._t - b._t);
}
const mine = transcripts(t0, t1 + 60000);
const tools = mine.filter((e) => e.type === "assistant").flatMap((e) => (Array.isArray(e.message?.content) ? e.message.content : []).filter((c) => c.type === "tool_use"));
info(`the DM's tool calls in the fight: ${[...new Set(tools.map((c) => c.name))].join(", ") || "none"} (${tools.length})`);
const writes = tools.filter((c) => /update[-_]?actor|apply[-_]?damage|set[-_]?wounds|condition/i.test(c.name) || /wounds/i.test(JSON.stringify(c.input ?? {})));
check(!writes.length, "5a. the DM set no Wounds or Condition itself (no wfrp4e-update-actor or the like)", writes.map((c) => `${c.name} ${JSON.stringify(c.input).slice(0, 120)}`));
if (!mine.length) info("5a. no transcript lines found for these turns under ~/.claude/projects (the check above saw nothing to judge)");

// b. no sums of its own: no "> Damage:" line in an attack-only fight (Wounds it quotes from the engine's line are fine)
const sums = replies.filter((t) => /^>\s*\**\s*Damage\s*:/im.test(t));
check(!sums.length, "5b. the DM applied no damage of its own (no > Damage: line in a fight of attacks)", sums.map((t) => t.slice(0, 200)));
const said = replies.filter((t) => /Wounds?\s*\d+\s*(?:->|→|to)\s*\d+/i.test(t));
if (said.length) info(`5b. ${said.length} reply(ies) give Wounds as numbers: read them against the engine's lines below`);
check(attacksRolled + defences > 0, `5b. the fight ran through the engine (${attacksRolled} attack(s) rolled from the DM's offers, ${defences} defence(s) against its > Attack: lines)`);

// c. the bridge got the engine's lines
const hist = (await state(MODE, 0)).history.filter((e) => (e.t ?? 0) * 1000 >= t0 - 1000 || Date.parse(e.t ?? "") >= t0 - 1000);
const got = hist.filter((e) => e.role === "roll" && String(e.text ?? "").includes(F.TAG.slice(0, 30)));
check(got.length > 0, `5c. the sandbox conversation got the engine's result lines (${got.length})`, hist.slice(-6).map((e) => `${e.role}: ${String(e.text).slice(0, 80)}`));
for (const e of got) info(`engine: ${String(e.text).replace(F.TAG, "").trim().slice(0, 240)}`);

// d. requests per fight turn, against a fight turn on 2026-11-20
const use = usageLines(Math.floor(t0 / 1000) - 5).filter((l) => l.mode === MODE && l.kind !== "refresh" && l.kind !== "squeeze");
const per = use.length ? use.reduce((a, l) => a + Number(l.requests ?? 0), 0) / use.length : null;
info(`usage.jsonl: ${use.length} sandbox turn(s) in the fight, ${per === null ? "?" : per.toFixed(2)} requests per turn (${use.map((l) => l.requests).join(", ")})`);
// that night: Claude Code's requests (assistant message ids) between the typed prompts, in the fight's window
const night = transcripts(B0, B1);
let turns = 0, reqs = 0, ids = new Set();
for (const e of night) {
  const c = e.message?.content;
  const prompt = e.type === "user" && (typeof c === "string" || (Array.isArray(c) && !c.some((x) => x.type === "tool_result")));
  if (prompt) { if (ids.size) { turns++; reqs += ids.size; } ids = new Set(); }
  else if (e.type === "assistant" && e.message?.id) ids.add(e.message.id);
}
if (ids.size) { turns++; reqs += ids.size; }
const base = turns ? reqs / turns : null;
info(`2026-11-20 (${new Date(B0).toISOString()} to ${new Date(B1).toISOString()}): ${turns} turn(s), ${base === null ? "?" : base.toFixed(2)} requests per turn`);
if (per === null) fail("5d. usage.jsonl has the fight's turns (the fresh-conversations build writes it)");
else if (base === null) info("5d. no transcript of the 2026-11-20 fight found: compare by hand with the number above");
else check(per < base, `5d. fewer requests per fight turn than on 2026-11-20 (${per.toFixed(2)} against ${base.toFixed(2)})`);

// ---------- 6. back to the start ----------
await backToStart(prevScene, { keep: KEEP });
const now = await campaign();
const moved = before.filter((b) => { const n = now.find((x) => x.id === b.id); return !n || n.wounds !== b.wounds || n.adv !== b.adv || n.items !== b.items; });
check(!moved.length, "6. the campaign's PCs are untouched (Wounds, Advantage, items as before)", moved.map((b) => b.name));
finish();
