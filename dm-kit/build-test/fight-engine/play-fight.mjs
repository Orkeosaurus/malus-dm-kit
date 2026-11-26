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
//   node dm-kit/build-test/fight-engine/play-fight.mjs --bleeding      the Bandit starts Bleeding 2: the round end
//                                                                      (issue #75 Build 1, check 10) with the DM in the loop
// It costs about six sandbox DM turns on the DM's model. Checks: the DM made no wfrp4e-update-actor call (or any
// other actor write) for Wounds in the fight and no Condition tool call (issue #56: a "> Do: condition" line, read
// from do.log, puts on only what an Oops! or the engine's lines gave), wrote no "Wounds" sum of its
// own beside the engine's lines, the bridge got the engine's lines, and the requests per fight turn in usage.jsonl
// are fewer than a fight turn's on 2026-11-20 (counted from that night's Claude Code transcript). The DM's replies
// are printed whole: read them for Rule Zero.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { F, sleep, fail, info, check, finish, inPage, ready, campaign, setupFight, backToStart, player } from "./fight-lib.mjs";
import { state, usageLines, refreshStatus, isDMProject, PANEL } from "../fresh-conversation/lib.mjs";

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const TURNS = Math.max(1, Number(arg("--turns", 6)));
const KEEP = process.argv.includes("--keep");
const BLEED = process.argv.includes("--bleeding");
const [B0, B1] = arg("--baseline", "2026-11-20T07:25:00Z/2026-11-20T07:50:00Z").split("/").map((x) => Date.parse(x));
const MODE = "tutorial";

let r0;
try { r0 = await refreshStatus(MODE); } catch (e) { r0 = { error: String(e?.message ?? e) }; }
if (!r0 || r0.error) { console.log("FAIL the bridge is running (Start Malus), restarted since the push", JSON.stringify(r0)); process.exit(1); }
const { prevScene } = await ready();
const before = await campaign();
const setup = await setupFight();
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const { PC, pcAttackOffer, attacksOnPC, rollAttack, defend, nextReply, say } = player(setup, MODE);
info(`the fight: ${PC} (${setup.pc.weaponName}, played by ${setup.pc.player ?? "?"}) against ${setup.foe.name}, on ${setup.hub}; ${TURNS} DM turns`);
if (BLEED) {
  const b = await inPage(async (uuid) => { const a = fromUuidSync(uuid); await a.addCondition("bleeding", 2); return { bleeding: a.hasCondition("bleeding")?.conditionValue ?? 0,
    roundEnd: globalThis.MalusRoundEnd?.build ?? null, activeGM: game.users.activeGM?.name ?? null, quiet: globalThis.MalusRoundEnd?.quiet ?? null }; }, setup.foe.uuid);
  info(`--bleeding: the ${setup.foe.name} is Bleeding ${b.bleeding}; round end ${b.roundEnd} (quiet ${b.quiet}), the pass runs in ${b.activeGM}'s window`);
  if (b.quiet) await inPage(() => { MalusRoundEnd.quiet = false; return true; });
}

// ---------- the fight ----------
const t0 = Date.now();
await sleep(1000);
let since = await say(`We are in a fight with the ${setup.foe.name} (it's on the combat tracker, right next to me). I attack it with my ${setup.pc.weaponName}.`);
const replies = [];
let attacksRolled = 0, defences = 0, roundMoved = false;
while (replies.length < TURNS) {
  const r = await nextReply(since);
  if (!r) { fail(`5. the DM answered turn ${replies.length + 1} within six minutes`); break; }
  replies.push(r.text);
  since = r.count;
  console.log(`\n----- DM turn ${replies.length} -----\n${r.text}\n`);
  if (replies.length >= TURNS) break;
  const foeDown = await inPage((foe) => (fromUuidSync(foe.uuid)?.system?.status?.wounds?.value ?? 1) === 0, setup.foe);
  if (foeDown) { info("the Bandit is down: the fight is over"); break; }
  // --bleeding: the round must end for check 10. The DM moves turns with "> Combat: next"; when two DM turns have gone
  // and no round has ended (the first PC step, 2026-11-26: nine DM turns and still round 1), the round moves on here,
  // as the tracker's "next round" button does, and the round end's line rides on the player's next message.
  if (BLEED && !roundMoved && replies.length >= 2) {
    roundMoved = true;
    const ended = await inPage((t0) => (globalThis.MalusRoundEnd?.lines ?? []).some((l) => l.at >= t0), t0 - 1000);
    if (!ended) {
      const mv = await inPage(async () => {
        const c = game.combats.find((x) => x.getFlag("world", "fightTest") && x.started);
        if (!c) return null;
        const was = c.round;
        await c.nextRound();
        return { was, now: c.round };
      });
      info(`10. no round had ended in ${replies.length} DM turns: the round moved on by the tracker (round ${mv?.was} -> ${mv?.now}), as its "next round" button does`);
      const t = Date.now();
      while (Date.now() - t < 60000) {
        const n = await inPage((t0) => (globalThis.MalusRoundEnd?.lines ?? []).filter((l) => l.at >= t0).length, t0 - 1000);
        if (n) break;
        await sleep(2000);
      }
    }
  }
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
// the engine's lines (checked in c): an Oops! in them is only rolled ("not applied: play it"), so a Condition it
// names and the Wounds it costs are the DM's to put on (#50's first PC step: Oops! 91, the Bandit Stunned itself)
const hist = (await state(MODE, 0)).history.filter((e) => (e.t ?? 0) * 1000 >= t0 - 1000 || Date.parse(e.t ?? "") >= t0 - 1000);
const got = hist.filter((e) => e.role === "roll" && String(e.text ?? "").includes(F.TAG.slice(0, 30)));
const oopses = got.flatMap((e) => [...String(e.text ?? "").matchAll(/Oops!, rolled [^:]*:(.*?)\(not applied/gis)].map((m) => m[1]));
const oopsGave = new Set(oopses.flatMap((t) => t.match(/\b(?:Ablaze|Bleeding|Blinded|Broken|Deafened|Entangled|Fatigued|Poisoned|Prone|Stunned|Surprised|Unconscious)\b/gi) ?? []).map((c) => c.toLowerCase()));
// Do lines (issue #56): a Condition goes on by a "> Do: condition" line now, never by a tool call. The lines are cut
// before the panel's history, so they are read from panel\logs\do.log; one is allowed only for what an Oops! (or
// another of the engine's lines) gave, and taking one off is the DM's call.
const ruled = new Set([...oopsGave, ...got.flatMap((e) => String(e.text ?? "").match(/\b(?:Ablaze|Bleeding|Blinded|Broken|Deafened|Entangled|Fatigued|Poisoned|Prone|Stunned|Surprised|Unconscious)\b/gi) ?? []).map((c) => c.toLowerCase())]);
let doLines = [];
try {
  doLines = fs.readFileSync(path.join(PANEL, "logs", "do.log"), "utf8").split(/\r?\n/).filter(Boolean)
    .map((l) => { try { return JSON.parse(l); } catch { return null; } })
    .filter((l) => l?.line && l.mode === MODE && l.turn !== "test" && l.t * 1000 >= t0 - 1000 && l.t * 1000 <= t1 + 60000);
} catch { /* no log yet: no lines */ }
const condOf = (line) => /^\W*>\W*Do\W*:\s*condition\s+[^,]+,\s*(.+?)\s*$/i.exec(line ?? "")?.[1] ?? null;
const conds = doLines.map((l) => ({ ...l, cond: condOf(l.line) })).filter((l) => l.cond);
const putOn = conds.filter((l) => !/(?:,\s*|\s)(?:off|removed)$/i.test(l.cond));
const unruled = putOn.filter((l) => !ruled.has(l.cond.replace(/\s*[x×]?\s*\d+$/, "").trim().toLowerCase()));
const writes = tools.filter((c) => /update[-_]?actor|apply[-_]?damage|set[-_]?wounds|condition/i.test(c.name) || /wounds/i.test(JSON.stringify(c.input ?? {})));
check(!writes.length, "5a. the DM made no Wounds or Condition tool call (no toggle-token-condition, wfrp4e-update-actor or the like: a Condition is a > Do: line)", writes.map((c) => `${c.name} ${JSON.stringify(c.input).slice(0, 120)}`));
check(!unruled.length, `5a. every "> Do: condition" line in the fight put on only what an Oops! or the engine's lines gave (${putOn.length} line(s))`, unruled.map((l) => `${l.line} -> ${l.result}`));
if (putOn.length) info(`5a. the DM's Condition lines: ${putOn.map((l) => `${l.line} -> ${l.result}`).join("; ")}`);
if (doLines.length > conds.length) info(`5a. other Do lines in the fight: ${doLines.filter((l) => !condOf(l.line)).map((l) => `${l.line} -> ${l.result}`).join("; ")}`);
if (!mine.length) info("5a. no transcript lines found for these turns under ~/.claude/projects (the check above saw nothing to judge)");

// b. no sums of its own: no "> Damage:" line in an attack-only fight (Wounds it quotes from the engine's line are fine),
// but one for each Oops! (its Wounds are the DM's line)
const sums = replies.filter((t) => /^>\s*\**\s*Damage\s*:/im.test(t));
check(sums.length <= oopses.length, `5b. the DM applied no damage of its own (no > Damage: line in a fight of attacks${oopses.length ? `, but up to ${oopses.length} for its Oops!` : ""})`, sums.map((t) => t.slice(0, 200)));
if (sums.length && oopses.length) info(`5b. ${sums.length} > Damage: line(s) beside ${oopses.length} Oops!: read them against the Oops! text below`);
const said = replies.filter((t) => /Wounds?\s*\d+\s*(?:->|→|to)\s*\d+/i.test(t));
if (said.length) info(`5b. ${said.length} reply(ies) give Wounds as numbers: read them against the engine's lines below`);
check(attacksRolled + defences > 0, `5b. the fight ran through the engine (${attacksRolled} attack(s) rolled from the DM's offers, ${defences} defence(s) against its > Attack: lines)`);

// c. the bridge got the engine's lines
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

// ---------- 10. the round end with the DM in the loop (issue #75 Build 1, --bleeding) ----------
if (BLEED) {
  const RE_TAG = "[Round end, from the DM Helper";
  const lines = await inPage((t0) => (globalThis.MalusRoundEnd?.lines ?? []).filter((l) => l.at >= t0).map((l) => ({ text: l.text, now: l.now, mode: l.mode })), t0 - 1000);
  for (const l of lines) info(`10. round-end line (${l.mode}${l.now ? ", at once" : ""}): ${l.text}`);
  const textOf = (e) => { const c = e.message?.content; return typeof c === "string" ? c : Array.isArray(c) ? c.filter((x) => x.type === "text").map((x) => x.text).join("\n") : ""; };
  const prompts = mine.filter((e) => e.type === "user" && textOf(e)).map(textOf);
  const carried = prompts.filter((p) => p.includes(RE_TAG));
  if (!lines.length) fail(`10. a round ended in the fight and its line was made (${replies.length} DM turns)`, { roundMoved });
  else {
    check(carried.length > 0, `10. a DM prompt held the "Round end" line (${carried.length} of ${prompts.length} prompts)`, prompts.map((p) => p.slice(0, 160)));
    const ownTurns = hist.filter((e) => e.role === "roll" && String(e.text ?? "").includes(RE_TAG));
    const fell = (t) => /Unconscious|\bdead\b|\bdied\b/.test(t);
    check(ownTurns.every((e) => fell(String(e.text))), "10. the round end cost no DM turn of its own (only someone falling is a turn at once)", ownTurns.map((e) => String(e.text).slice(0, 160)));
    const foe = setup.foe.name.toLowerCase();
    const again = doLines.filter((l) => condOf(l.line) && l.line.toLowerCase().includes(foe) && /bleeding|fatigued|prone/i.test(condOf(l.line)) && !/off|removed/i.test(condOf(l.line)));
    const dmg = replies.filter((t) => new RegExp(`^>\\s*\\**\\s*Damage\\s*:\\s*${setup.foe.name}`, "im").test(t) && /bleed/i.test(t));
    check(!again.length && !dmg.length, "10. the DM applied nothing of the round end again (no Bleeding damage line, no Bleeding, Fatigued or Prone put on)", { again: again.map((l) => l.line), dmg: dmg.map((t) => t.slice(0, 160)) });
  }
}

// ---------- 6. back to the start ----------
await backToStart(prevScene, { keep: KEEP });
const now = await campaign();
const moved = before.filter((b) => { const n = now.find((x) => x.id === b.id); return !n || n.wounds !== b.wounds || n.adv !== b.adv || n.items !== b.items; });
check(!moved.length, "6. the campaign's PCs are untouched (Wounds, Advantage, items as before)", moved.map((b) => b.name));
finish();
