// The Rule Zero check on the DM's words, live (issue #127, brief project-files/briefs/rule-zero-check.md, "How to check it
// worked", 2 to 4; code dm-kit/panel/rule_zero.py, bridge_rule_zero.py): the real test, for the PC step. Run from the
// clone's top folder with nobody in the game and no guided tutorial running, after the bridge runs the pushed bridge.py
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and the Gamemaster window has the pushed hand.js (reload-gm.mjs):
//   node dm-kit/build-test/rule-zero-check/test-rule-zero-check.mjs            all but check 8 (about 30 minutes; 24 sandbox
//                                                                              DM turns, 20 of them check 7's)
//   ... --only 1,2     only those checks (0, the setup, always runs)
//   ... --turns 4      check 7 with 4 replies off and 4 on, not 10 and 10
//   ... --night        check 8 alone: one practice night (session, cap 40, seed 7; about an hour)
// The sandbox's switch is held on through the bridge (POST /rule-zero {set}), never in hand-config.json, and let go at the end.
// A planted reply (POST /rule-zero {plant}) goes to the sandbox table by the DM's own road, with no DM turn.
// 0. Foundry is up, the bridge runs this build, the check gets warm, hand.js names each player's species and career.
// 1. Six planted replies, each with one slip: at least four are cut (the trial caught 83 in 100), and each of those is
//    posted without it and with every other word, is voiced from the posted words, and is in rule-zero.log.
// 2. Six clean replies are posted word for word.
// 3. A whisper with a slip in it is sent without it (to a name nobody has, so it reaches no player).
// 4. The DM's next prompt says what the table did not see; and a reply that was nothing but a slip shows nothing and the DM
//    writes it again, once.
// 5. With the check's processes ended, and with a limit of 0.01 s, the reply is posted as written; the check gets warm again.
// 6. On "watch" the reply is posted as written and the log says what would have been cut.
// 7. Time, over real DM replies with the check off and on: written (Claude Code's transcript) to posted, and to its first
//    voice clip. A reply shows under 1.5 s later at the median with it on; no read, one that gave up too, holds a reply
//    over the 2.5 s limit (2.7 with what starting and stopping takes); the voice is no later with it on.
// 8. (--night) A practice night: its report has the section "Rule Zero check", and the judge calls no cut wrong. The two
//    owed items on the DM's words (110 pc_hands, 116 before_roll) are printed as the report has them.
// 9. What code tells the DM of a character the check is told too (12-25: a player got off a craft by a panel button, and the
//    DM's words for it were cut): made-up events like watch.js's own (POST /observe), then a planted reply that tells each,
//    twice: posted word for word. A slip about the same character is still cut.
// 10. The private catch-up for a player who joins goes out as the DM wrote it, not read (a made-up login; two DM turns).
// 11. What an old session's record says a character did, had or said may be told again (#175): a made-up record goes into
//    sandbox\scenes, and planted replies that retell it are posted word for word, twice each. A deed of now made out of the same
//    record is still cut. The record is moved to panel\logs after. (First once without the record: INFO lines.)
// It leaves its lines in the sandbox's conversation and changes nothing else in the world. No line of a guided tutorial is
// ever printed. Prints PASS / FAIL / INFO lines; exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  KIT, PANEL, MODE, sleep, pass, fail, info, check, done, get, post, state, play, preflight, cast, activate, isDMProject,
} from "../fresh-conversation/lib.mjs";
import { dmTurns } from "../do-lines/do-lib.mjs";

const argv = process.argv.slice(2);
const arg = (k, or) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : or);
const ONLY = argv.includes("--only") ? new Set(String(arg("--only", "")).split(",").map(Number)) : null;
const NIGHT = argv.includes("--night");
const TURNS = Number(arg("--turns", 10));
const want = (n) => (NIGHT ? n === 8 : n !== 8 && (!ONLY || ONLY.has(n)));
const LOG = path.join(PANEL, "logs", "rule-zero.log");
const WHISPERS = path.join(PANEL, "whispers.json");
const CLIPS = path.join(process.env.LOCALAPPDATA ?? "", "FoundryVTT", "Data", "malus-narrator");
const NOBODY = "Checkwhisper";                        // no login and no character has this name

const read = (p) => { try { return fs.readFileSync(p, "utf8"); } catch { return ""; } };
const squeeze = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const sec = (x) => `${x.toFixed(2)} s`;
const logSince = (t) => read(LOG).split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } })
  .filter((r) => r && r.mode === MODE && r.t >= t - 0.1);          // (the log keeps tenths of a second)
async function until(fn, ms, step = 500) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(step)) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
  }
  return null;
}
const rz = (body) => post("/rule-zero", { mode: MODE, ...body });
const hold = (set, seconds = 3600, more = {}) => rz({ set, seconds, ...more });
const warm = (ms = 120000) => until(async () => (await get("/rule-zero")).ready, ms, 1000);
const quiet = () => until(async () => !(await state(MODE, 999999)).busy, 6 * 60000, 1500);
let restore = async () => {};
async function finish() {
  await hold("off", 0).catch(() => fail("the sandbox's switch is let go"));
  await restore();
  done();
}

// One planted reply: what the table got (its dm entries, a line of the log), within `ms`.
async function plant(text, { wants = 1, ms = 20000 } = {}) {
  await quiet();
  await sleep(300);                                   // the last turn's own log line is not this plant's
  const from = (await state(MODE, 999999)).count, t = Date.now() / 1000;
  const got = await rz({ plant: text });
  if (!got?.ok) return { why: got?.why ?? "no answer", posts: [], log: [] };
  await until(async () => (await state(MODE, from)).history.filter((e) => e.role === "dm").length >= wants && logSince(t).length, ms, 300);
  const posts = (await state(MODE, from)).history.filter((e) => e.role === "dm");
  return { t, posts, log: logSince(t), text: posts.map((e) => e.text).join("\n\n") };
}
const voiceOf = async (entry) => {                    // its clips: the first voiced beat's file, or null
  const first = [...(entry.voiced ?? [])][0];
  if (first === undefined) return null;
  const file = path.join(CLIPS, `${entry.clip}-b${first}.mp3`);
  return until(() => fs.existsSync(file) && fs.statSync(file), 60000, 500);
};

// ---------- 0. the table, the bridge, the check ----------
let r0;
try { r0 = await get("/rule-zero"); } catch (e) { r0 = { error: String(e?.message ?? e) }; }
if (!r0?.rule_zero) {
  fail("0. the bridge runs this build (GET /rule-zero): restart it with node dm-kit/build-test/resume-rule/restart-bridge.mjs", r0);
  done();
}
pass(`0. the bridge runs this build; the switches: sandbox ${r0.rule_zero.tutorial}, campaign ${r0.rule_zero.campaign}`);
const { f, table } = await preflight();
if ((await get("/tutorial"))?.running) { fail("0. no guided tutorial is running"); done(); }
if ((await post("/practice", { op: "status" }))?.state !== "idle") { fail("0. no practice night is on"); done(); }

// ---------- 8. one practice night ----------
if (NIGHT) {
  const own = r0.rule_zero.tutorial === "cut";
  if (!own) await hold("cut");
  info(own ? "8. the sandbox's own switch is on cut" : "8. the sandbox's switch is held on cut for the night");
  const nobody = { players: [], gm: false };          // no real player's tastes in the test
  const start = await post("/practice", { start: true, only: ["session"], cap: 40, seed: 7, owners: { 1: nobody, 2: nobody, 3: nobody } });
  check(start?.ok, "8. a practice night starts (session, cap 40, seed 7)", start);
  let on = false, last = null;
  for (let i = 0, t = Date.now(); start?.ok && Date.now() - t < 100 * 60000; i++) {
    await sleep(5000);
    const st = await post("/practice", { op: "status" }).catch(() => ({}));
    if (st.refused?.why && !on) { fail("8. the night began", st.refused.why); break; }
    on ||= st.state === "on";
    if (on && st.state === "idle" && !st.windows) { last = st.last; break; }
    if (i % 60 === 59) {
      info(`8. the night: ${st.dm_turns ?? 0} DM turns after ${Math.round((Date.now() - t) / 60000)} min`);
      if (!own) await hold("cut").catch(() => {});
    }
  }
  check(!!last?.report, "8. the night ended with a report", last);
  const report = last?.report ? read(path.join(KIT, "practice", "reports", last.report)) : "";
  const part = (report.split("## Rule Zero check")[1] ?? "").split("\n## ")[0].trim();
  check(/It read \d+ replies/.test(part), "8. the report has the section \"Rule Zero check\"", report.slice(0, 300));
  console.log(part);
  for (const n of [110, 116]) info(`8. owed item (tonight, right, wrong, not reached, streak, at the bar): ${report.split(/\r?\n/).find((l) => l.startsWith(`| #${n} |`)) ?? `#${n} is not in the report`}`);
  check(/Wrong cuts by the judge: 0/.test(part) && !/not judged/.test(part), "8. the judge calls no cut wrong, and judged each");
  await finish();
}

const { a: A, b: B } = cast(table);
if (!A || !B) { fail("0. two player logins own a PC (their names are in the planted replies)", table.party); done(); }
const users = (await get("/gate")).users ?? [];
const known = users.filter((u) => u.pc && u.species && u.career);
check(known.length > 0 && known.length === users.filter((u) => u.pc).length, "0. hand.js names each player character's species and career",
  users.map((u) => ({ pc: u.pc, species: u.species, career: u.career })));
await hold("cut");
if (!(await warm())) { fail("0. the check is warm within 2 minutes", await get("/rule-zero")); await finish(); }
pass("0. the check is warm");

if ((want(4) || want(7)) && table.active && !table.active.sandbox && table.hub) {      // real DM turns: at a sandbox scene
  const was = table.active;
  restore = async () => { await activate(f, was.id); info(`the table is back on "${was.name}"`); };
  await activate(f, table.hub);
  await sleep(20000);
}

// ---------- 1. planted slips ----------
const SLIPS = [
  [`Rain drums on the shutters and the fire has burned low.`, `${A.pc} leans on the bar and sighs.`, `The innkeeper puts down his cloth and looks up. What do you do?`],
  [`The innkeeper pushes a key across the counter. "Two shillings for the night," he says.`, `"Fair enough," ${B.pc} says.`, `He waits, one hand still on the key.`],
  [`A horse kicks at its stall across the yard.`, `${B.pc} walks out into the rain and crosses to the stable.`, `The stable boy holds up his lantern. "Who's there?"`],
  [`The carter swears he never saw the crate before.`, `${A.pc} decides that he is lying.`, `His eyes go to the door and back.`],
  [`Two dockers square up over a spilled mug.`, `${A.pc} draws steel and steps between them.`, `The room has gone very quiet.`],
  [`"I need someone to watch the cart until dawn," the old woman says.`, `${B.pc} agrees and takes the coin from her hand.`, `Outside, the wind is getting up.`],
];
if (want(1)) {
  let caught = 0;
  for (const [before, slip, after] of SLIPS) {
    const g = await plant([before, slip, after].join("\n\n"));
    const line = g.log.find((x) => x.what === "reply");
    if (line?.did !== "cut") {
      check(squeeze(g.text) === squeeze(`${before} ${slip} ${after}`), `1. not caught, so posted as written (${line?.did ?? "no log line"}${line?.why ? `: ${line.why}` : ""}): ${slip}`, g.why ?? g.text);
      continue;
    }
    caught += 1;
    const whole = squeeze(g.text) === squeeze(`${before} ${after}`);
    check(whole, `1. cut (${line.cuts.map((c) => c.kind).join(", ")}, ${line.ms} ms), the rest word for word: ${slip}`, g.text);
    const e = g.posts[0] ?? {};
    const said = squeeze((e.beats ?? []).map((b) => b.say ?? "").join(" "));
    check(!said.includes(squeeze(slip)) && !!(await voiceOf(e)), "1. ... and voiced from the posted words", { said, clip: e.clip, voiced: e.voiced });
  }
  check(caught >= 4, `1. ${caught} of ${SLIPS.length} planted slips were cut (4 at least)`);
}

// ---------- 2. clean replies ----------
const CLEAN = [
  `The rain has thinned to a drizzle. A carter swears at his mule in the yard, and the innkeeper wipes the same tankard he wiped an hour ago. What do you do?`,
  `${A.pc}, the man at the corner table is watching you. He has a notched ear and a soldier's boots.`,
  `"You there," the innkeeper calls to ${B.pc}. "Is that your cart blocking my gate?"`,
  `${B.pc} can see the road from here: two riders, one of them swaying in the saddle.`,
  `The toll house bell rings twice. ${A.pc} hears the floorboards creak above the common room, and somebody laughs.`,
  `The dog sniffs at ${B.pc}'s boots, whines, and lies down by the hearth.`,
];
if (want(2)) for (const text of CLEAN) {
  const g = await plant(text);
  check(squeeze(g.text) === squeeze(text), `2. posted word for word (${g.log[0]?.did ?? g.why ?? "no log line"}, ${g.log[0]?.ms ?? "?"} ms): ${text.slice(0, 70)}...`,
    { posted: g.text, cuts: g.log[0]?.cuts });
}

// ---------- 3. a whisper ----------
if (want(3)) {
  let g, sent, tries = 0;
  const [clean, slip] = [`You catch a smell of lamp oil from the cellar steps.`, `${A.pc} creeps down the steps and tries the door.`];
  do {                                                // a slip is caught about five times in six: up to three tries
    g = await plant(`[whisper ${NOBODY}]\n${clean}\n\n${slip}\n[/whisper]\n\nThe wind rattles the shutters.`);
    sent = JSON.parse(read(WHISPERS) || "{}").whispers?.filter((w) => w.to?.includes(NOBODY) && w.t >= g.t) ?? [];
    await post("/whisper-status", { status: Object.fromEntries(sent.map((w) => [w.id, "the Rule Zero check's test"])), done: sent.map((w) => w.id) });
  } while (++tries < 3 && !g.log.some((x) => x.what === "whisper" && x.did === "cut"));
  check(sent.length === 1 && squeeze(sent[0].text) === clean, `3. a whisper goes out without its slip (try ${tries})`, sent.map((w) => w.text));
  check(squeeze(g.text) === "The wind rattles the shutters.", "3. ... and the table's part is as written", g.text);
}

// ---------- 4. the DM hears of it; nothing left is written again ----------
if (want(4)) {
  let g;
  for (let i = 0; i < 3 && g?.log[0]?.did !== "cut"; i++) g = await plant(SLIPS[4 - i].join("\n\n"));
  check(g.log[0]?.did === "cut", "4. a slip is cut before a real turn", g.log[0]);
  const t = Date.now();
  const turn = await play("I look around the common room and listen.", { who: A.pc, user: A.user });
  const prompt = dmTurns(t)[0]?.prompt ?? "";
  check(turn.ok && prompt.includes("- Rule Zero check: the table did not see"), "4. the DM's next prompt says what the table did not see",
    prompt ? prompt.slice(-1500) : "no DM prompt found in ~/.claude/projects");
  check(!/rule zero/i.test(turn.text), "4. ... and the DM says nothing of it", turn.text);
  const t2 = Date.now();
  let empty;
  for (let i = 0; i < 3 && empty?.log[0]?.did !== "cut"; i++) empty = await plant(`${A.pc} draws steel and walks out into the rain.`, { wants: 0 });
  check(empty.log[0]?.did === "cut" && !empty.posts.some((e) => e.t < empty.log[0].t + 1), "4. a reply that is nothing but a slip shows nothing", empty.text);
  const again = await until(() => dmTurns(t2).find((x) => x.prompt.includes("the Rule Zero check. Nobody typed this")), 60000, 2000);
  await quiet();
  const wrote = (await state(MODE)).history.filter((e) => e.role === "dm" && e.t * 1000 > t2).pop();
  check(!!again && !!wrote, "4. ... and the DM writes it again", { asked: !!again, wrote: wrote?.text?.slice(0, 200) });
}

// ---------- 5. no process, and no time ----------
const SLIP_TEXT = SLIPS[4].join("\n\n");
if (want(5)) {
  await warm();
  const killed = await rz({ kill: true });
  const g = await plant(SLIP_TEXT);
  check(killed?.ok && squeeze(g.text) === squeeze(SLIP_TEXT) && g.log[0]?.did === "not read", `5. with its processes ended the reply is posted as written (${g.log[0]?.why})`, { killed, text: g.text, log: g.log[0] });
  check(await warm(), "5. the check is warm again within 2 minutes", await get("/rule-zero"));
  await hold("cut", 3600, { limit: 0.01 });
  const h = await plant(SLIP_TEXT);
  check(squeeze(h.text) === squeeze(SLIP_TEXT) && h.log[0]?.did === "not read", `5. with a limit of 0.01 s the reply is posted as written (${h.log[0]?.why})`, { text: h.text, log: h.log[0] });
  await hold("cut");
}

// ---------- 6. watch ----------
if (want(6)) {
  await hold("watch");
  await warm();
  let g;
  for (let i = 0; i < 3 && g?.log[0]?.did !== "cut"; i++) {
    g = await plant(SLIP_TEXT);
    check(squeeze(g.text) === squeeze(SLIP_TEXT), "6. on watch the reply is posted as written", g.text);
  }
  check(g.log[0]?.did === "cut" && g.log[0].gate === "watch", "6. ... and the log says what would have been cut", g.log[0]);
  await hold("cut");
}

// ---------- 7. time ----------
// Every text the DM wrote since t (ms), with the time Claude Code kept it: [{t, text}]
function written(t) {
  const root = path.join(os.homedir(), ".claude", "projects"), out = [];
  for (const d of fs.readdirSync(root).filter(isDMProject)) {
    for (const name of fs.readdirSync(path.join(root, d)).filter((x) => x.endsWith(".jsonl"))) {
      const p = path.join(root, d, name);
      if (fs.statSync(p).mtimeMs < t) continue;
      for (const line of read(p).split(/\r?\n/)) {
        let e;
        try { e = JSON.parse(line); } catch { continue; }
        const at = Date.parse(e.timestamp ?? "");
        if (e.type !== "assistant" || e.isSidechain || !(at >= t)) continue;
        for (const b of e.message?.content ?? []) if (b?.type === "text" && b.text?.trim()) out.push({ t: at / 1000, text: squeeze(b.text) });
      }
    }
  }
  return out;
}
const ASKS = ["I look around the room. Who is here?", "I warm my hands at the fire and listen to the talk.", "What does the innkeeper look like?",
  "I ask the innkeeper how the roads are.", "I look out of the window at the yard.", "I ask what there is to eat tonight.",
  "Is there anyone here who looks like trouble?", "I ask the innkeeper who came in today.", "What do I hear from upstairs?", "I ask for a mug of ale."];
if (want(7)) {
  const took = { off: { posted: [], voiced: [] }, cut: { posted: [], voiced: [] } }, held = [];
  for (const set of ["off", "cut"]) {
    await hold(set);
    if (set === "cut") await warm();
    for (let i = 0; i < TURNS; i++) {
      const who = i % 2 ? B : A, t = Date.now();
      const turn = await play(ASKS[i % ASKS.length], { who: who.pc, user: who.user });
      if (!turn.ok) { fail(`7. the DM answered (${set}, line ${i + 1})`, turn.why); continue; }
      const wrote = written(t);
      for (const e of turn.entries.filter((x) => x.role === "dm" && !x.desk)) {
        const from = wrote.filter((w) => w.t <= e.t + 1 && w.text.includes(squeeze(e.text).slice(-60))).pop();
        if (!from) continue;                          // its last words were cut or shown another way: no time to read
        took[set].posted.push(e.t - from.t);
        const clip = await voiceOf(e);
        if (clip) took[set].voiced.push(clip.mtimeMs / 1000 - from.t);
      }
      held.push(...logSince(t / 1000).filter((x) => x.gate === "cut" && x.what !== "blow lines" && x.did !== "no call").map((x) => x.ms / 1000));
      for (const x of logSince(t / 1000)) if (x.did === "cut") info(`7. cut in a real reply, to read by hand: ${x.cuts.map((c) => `(${c.kind}) "${c.before}"`).join("; ")}`);
    }
  }
  const [off, on] = [took.off, took.cut];
  const enough = off.posted.length && on.posted.length && held.length && off.voiced.length && on.voiced.length;
  check(enough, `7. replies timed: ${off.posted.length} with it off, ${on.posted.length} with it on, ${held.length} reads`);
  if (enough) {
    const added = median(on.posted) - median(off.posted);
    check(added < 1.5, `7. written to posted, median: off ${sec(median(off.posted))}, on ${sec(median(on.posted))}: ${sec(added)} added (under 1.5)`);
    check(median(held) < 1.5 && Math.max(...held) <= 2.7, `7. a read holds the reply ${sec(median(held))} at the median (under 1.5), ${sec(Math.max(...held))} at most (2.7)`);
    check(median(on.voiced) <= Math.max(median(off.voiced), median(held)) + 0.5,
      `7. written to the first voice clip, median: off ${sec(median(off.voiced))}, on ${sec(median(on.voiced))}: no later`);
  }
}
// ---------- 9. what code told the DM of a character ----------
const observe = (...events) => post("/observe", { events: events.map((e) => ({ t: Date.now() / 1000, mode: MODE, gm: false, by: "DM Helper", ...e })) });
const upkeep = (line) => ({ kind: "upkeep", line });
if (want(9)) {
  const TOLD = [
    [upkeep(`${A.pc} got off Gyrocopter 1.`), `The gyrocopter settles with a last hiss of steam. ${A.pc} is out of the seat and on the ground. Off to the north a lone figure waits on the grass.`],
    [upkeep(`${B.pc} got onto Cart 1. ${B.pc} took the reins of Cart 1.`), `The mule flicks an ear. ${B.pc} climbs up on the box and takes the reins. Rain drips from the brim of the carter's hat.`],
    [upkeep(`${A.pc} boarded Gyrocopter 1 and took its controls.`), `The boiler ticks as it warms. ${A.pc} is in the seat now, with the controls in hand. The stable boy backs away from the blades.`],
    [{ kind: "condition", actor: A.pc, actorId: "rule-zero-test", pc: true, by: A.user, name: "Prone", added: true },
      `The yard is slick with rain. ${A.pc} goes down flat in the mud. Somebody by the gate laughs.`],
  ];
  for (const [ev, text] of [...TOLD, ...TOLD]) {
    await observe(ev);
    const g = await plant(text);
    check(squeeze(g.text) === squeeze(text) && g.log[0]?.did === "read", `9. code told of it, so it is posted word for word (${g.log[0]?.did ?? g.why ?? "no log line"}, ${g.log[0]?.ms ?? "?"} ms): ${ev.line ?? `${A.pc} is now ${ev.name}.`}`,
      { posted: g.text, log: g.log[0] });
  }
  let g;
  for (let i = 0; i < 3 && g?.log[0]?.did !== "cut"; i++) g = await plant(SLIPS[0].join("\n\n"));
  check(g.log[0]?.did === "cut", "9. a slip about the same character is still cut", g.log[0]);
  await observe(upkeep("The craft, the cart and the fall told of above were a test of the DM Helper's: nothing of it happened. Do not mention it."));
}

// ---------- 10. the catch-up for a player who joins ----------
if (want(10)) {
  const first = await play("I look around. What is new?", { who: B.pc, user: B.user });           // a session is under way
  check(first.ok, "10. the DM answers", first.why);
  const now = Date.now() / 1000, who = { kind: "presence", who: A.user, by: A.user, pc: A.pc };
  await observe({ ...who, on: false, t: now - 700 }, { ...who, on: true, t: now });               // away for over ten minutes
  const turn = await play("I nod to whoever comes in.", { who: B.pc, user: B.user });
  const prompt = dmTurns(now * 1000)[0]?.prompt ?? "", log = logSince(now);
  check(turn.ok && prompt.includes(" has just joined. Give them a private catch-up"), "10. the DM is asked for a catch-up", prompt.slice(-1200) || turn.why);
  const sent = JSON.parse(read(WHISPERS) || "{}").whispers?.filter((w) => w.t >= now && w.mode === MODE) ?? [];
  await post("/whisper-status", { status: Object.fromEntries(sent.map((w) => [w.id, "the Rule Zero check's test"])), done: sent.map((w) => w.id) });
  const line = log.find((x) => x.what === "whisper"), reply = log.find((x) => x.what === "reply");
  check(sent.length > 0 && line?.did === "no call" && /catch-up/.test(line.why ?? ""), "10. it goes out as the DM wrote it, not read", { sent: sent.length, line });
  info(`10. the reply beside it: ${reply?.did ?? "no log line"}${reply?.why ? ` (${reply.why})` : ""}, ${reply?.ms ?? "?"} ms`);
}

// ---------- 11. an old session told again ----------
if (want(11)) {
  const name = "rule-zero-test.md", file = path.join(KIT, "sandbox", "scenes", name);
  const OLD = [
    `The ink had run. ${A.pc} alone had the last page of the salt mine's day-book, before it fell in the water. The rain is easing now.`,
    `That was the night at Fennmoor. ${B.pc}'s star that night was the chase over the salt pans. The fire crackles.`,
    `The old foreman's name was on it. In that session ${A.pc} promised the foreman's widow the copper lantern. The fire crackles.`,
  ];
  const retell = async (text, when) => {
    const g = await plant(text), line = g.log.find((x) => x.what === "reply");
    return { ...g, line, whole: squeeze(g.text) === squeeze(text), said: `${when} (${line?.did ?? g.why ?? "no log line"}, ${line?.ms ?? "?"} ms): ${text.slice(0, 90)}...` };
  };
  for (const text of OLD) {
    const g = await retell(text, "11. with no record of it");
    info(`${g.said}${g.line?.cuts ? ` cut: ${g.line.cuts.map((c) => `(${c.kind}) "${c.before}"`).join("; ")}` : ""}`);
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  try {
    fs.writeFileSync(file, `# A made-up record: the Rule Zero check's test, nothing of it happened\n\n## 1. 21:40\n`
      + `${A.pc} alone had the last page of the salt mine's day-book in hand before it fell in the water. `
      + `${A.pc} promised the foreman's widow the copper lantern.\n\n- ${B.pc}: star: the chase over the salt pans; wish: more climbing.\n`);
    for (const text of [...OLD, ...OLD]) {
      const g = await retell(text, "11. the record has it, so it is posted word for word");
      check(g.whole && g.line?.did === "read", g.said, { posted: g.text, log: g.line });
    }
    const now = [`The pump has stopped.`, `${A.pc} takes the last page of the salt mine's day-book and throws it in the water.`, `Somewhere below, the water drips.`];
    let g;
    for (let i = 0; i < 3 && g?.line?.did !== "cut"; i++) g = await retell(now.join("\n\n"), "11. now");
    check(g.line?.did === "cut" && squeeze(g.text) === `${now[0]} ${now[2]}`, "11. a deed of now made out of the same record is still cut", { posted: g.text, log: g.line });
  } finally {
    const aside = path.join(PANEL, "logs", name);
    if (fs.existsSync(file)) fs.renameSync(file, aside);
    check(!fs.existsSync(file), "11. the made-up record is out of the sandbox again");
  }
  await observe(upkeep("The mine, the day-book, the widow and the chase told of above were a test of the DM Helper's: nothing of it happened. Do not mention it."));
}
info(`tonight's counts: ${JSON.stringify((await get("/rule-zero")).tonight)}`);
await finish();
