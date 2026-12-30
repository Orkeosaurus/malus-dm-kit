// The DM's turn stays with the tracker, and a silent fight's nudge goes to the one whose turn it is (issues #141 and #142,
// brief project-files/briefs/rehearsal-fixes.md, parts 3 and 4): the real test in Foundry, for the PC step. Run from the
// clone's top folder with Foundry up, no player in the game and no music, no guided tutorial and no practice night on, the
// push deployed, the bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and every Gamemaster window
// and the hidden login reloaded (reload-gm.mjs --if-stale; node dm-kit/panel/claude-login.mjs):
//   node dm-kit/build-test/rehearsal-fixes/test-fixes.mjs           about twelve minutes, four sandbox DM turns
//   node dm-kit/build-test/rehearsal-fixes/test-fixes.mjs --second  number 5 alone, about three minutes
//   node dm-kit/build-test/rehearsal-fixes/test-fixes.mjs --stop    number 6 alone, about four minutes, two or three DM turns
//   node dm-kit/build-test/rehearsal-fixes/test-fixes.mjs --xp      number 7 alone, about five minutes, three DM turns
//   node dm-kit/build-test/rehearsal-fixes/test-fixes.mjs --keep    no sandbox reset at the end
// The other three fixes are tested by the case files on the real Haiku (../gate/test-gate.mjs --only 1 and
// ../rule-zero-check/trial.mjs, with --evening too) and by a second rehearsal (../campaign-rehearsal/rehearse.mjs).
// In the sandbox only: fight-lib's fight on the hub (a sandbox copy a player owns against "Test Bandit"), nobody attacks. The
// DM's replies that are wrong on purpose are planted (POST /rule-zero {plant}: a reply shown by the DM's own road, no DM turn).
//   1  a reply that gives the foe the turn on the PC's: the DM gets one line, its prompt has the tracker's line, and its
//      next reply gives nobody else the turn and ends nobody's
//   2  a reply that is right: no line
//   3  the quiet timer in a fight: the DM is told who the table waits for, and asks that player
//   4  a hidden foe's turn: no line, whatever the reply says of turns, so nothing gives it away
//   5  a foe whose Action this Round is made attacks again: refused by code, the DM told so, nobody struck (only with no
//      Gamemaster window in: the test marks that Action in the hidden login's own memory, so that login must be the table)
//   6  a player asks to stop while a reply's fight lines are still to be played: they are dropped, nobody is struck, the DM is
//      told which, goes on with none of it, and leaves the fight on the tracker for next time (part 7); the quiet timer after
//      that plays no turn either
//   7  the DM says that the XP is with Dustin and writes no xp line (a player asks for just that sentence): it is asked for the
//      lines at once and writes them (they wait in the sandbox's own proposal, moved aside at the end)
//   8  back to the start
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart } from "../fight-engine/fight-lib.mjs";
import { get, post, state } from "../fresh-conversation/lib.mjs";
import { dmTurns } from "../do-lines/do-lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), MODE = "tutorial", KEEP = process.argv.includes("--keep");
const T = await import(pathToFileURL(path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator", "turn-check.js")).href);
const NOTE = "[Fight, from the DM Helper.] The tracker is on round";
const LOOK = 15000;               // combat.js looks every 2 s and lets a reply stand for a look or two: a note is out by then

async function until(fn, ms, step = 1000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(step)) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
  }
  return null;
}
const count = async () => (await state(MODE, 999999)).count;
const since = async (n) => (await state(MODE, n)).history ?? [];
// nothing running and nothing new for `s` seconds: the last turn's own lines are all in
async function quiet(s = 10, ms = 6 * 60000) {
  let last = -1, at = Date.now();
  return until(async () => {
    const st = await state(MODE, 999999);
    if (st.busy || st.count !== last) { last = st.count; at = Date.now(); return false; }
    return Date.now() - at >= s * 1000;
  }, ms);
}
const rz = (body) => post("/rule-zero", { mode: MODE, ...body });
const engineQuiet = (on) => ev(`MalusFight.ask("quiet", ${!!on})`, 15000);

// ---------- 0. the table, the bridge, the fight ----------
const on = await get("/rule-zero").catch(() => null);
if (!on?.rule_zero) { fail("0. the bridge answers (GET /rule-zero)", on); finish(); }
if ((await get("/tutorial").catch(() => null))?.running) { fail("0. no guided tutorial is running"); finish(); }
if ((await post("/practice", { op: "status" }).catch(() => null))?.state !== "idle") { fail("0. no practice night is on"); finish(); }
const { prevScene, st: engine } = await ready();
info(`the table's window is ${engine.user}'s: this run is the one ${engine.user === "Claude" ? "with NO Gamemaster window" : "WITH a Gamemaster window"}`);
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "0. the world is backed up before the test changes anything", bk);
} catch (e) { fail("0. the world backup", e.message); finish(); }
const before = await campaign();
await post("/new", { mode: MODE });      // a fresh sandbox conversation: with an earlier run's "we stop here" in it the DM ended the test's fight itself
await engineQuiet(true);
const setup = await setupFight();
if (setup.error) { fail("0. set-up", setup.error); await engineQuiet(false); await backToStart(prevScene, { keep: true }); finish(); }
const FOE = setup.foe.name, PC = setup.pc.token.replace(/\s*\(Tutorial\)\s*$/i, "").trim(), FIRST = PC.split(/\s+/)[0];
info(`the fight: ${PC}, ${setup.pc.player ? "a player's" : "nobody's"}, against ${FOE}, on ${setup.hub}`);

// the tracker on one of the two, its line shown or hidden; what turn-check.js reads of it
const turnTo = (who, hidden = false) => inPage(async ({ pc, foe, who, hidden }) => {
  const c = game.combats.find((x) => x.getFlag("world", "fightTest")), it = (cb) => (who === "pc" ? cb.actorId === pc : cb.tokenId === foe);
  await c.combatants.find(it).update({ hidden });
  const i = c.turns.findIndex(it);
  if (c.turn !== i) await c.update({ turn: i });
  await window.__ft.sleep(1500);
  return { round: c.round, turn: c.turn, name: c.combatant?.name ?? null, turns: c.turns.map((t) => ({ name: t.name, pc: t.actorId === pc, players: [], hidden: !!t.hidden })) };
}, { pc: setup.pc.id, foe: setup.foe.token, who, hidden });

// a reply shown to the table as the DM's own, and whether the DM was told of it
async function plant(text) {
  await quiet();
  const from = await count(), t = Date.now(), got = await rz({ plant: text });
  if (!got?.ok) return { error: got?.why ?? "no answer" };
  const shown = await until(async () => (await since(from)).find((e) => e.role === "dm"), 20000);
  if (!shown) return { error: "the planted reply did not reach the table" };
  const note = await until(async () => (await since(from)).find((e) => String(e.text).includes(NOTE)), LOOK);
  return { from, t, note: note?.text ?? null };
}
// the DM's turn on a line that is in: its prompt from Claude Code's own record, and what it wrote
async function answer(from, t, has) {
  const wrote = await until(async () => { const e = (await since(from)).filter((x) => x.role === "dm"); return !(await state(MODE, 999999)).busy && e.length ? e : null; }, 5 * 60000, 2000);
  const turn = await until(() => dmTurns(t - 1000).find((x) => x.prompt.includes(has)), 20000, 2000);
  return { prompt: turn?.prompt ?? "", text: (wrote ?? []).map((e) => e.text).join("\n\n") };
}
const passesTurn = (text) => /^\s*>\s*Combat:\s*next/im.test(text);

async function checks() {
  // 1. the DM's words give the foe the turn, the tracker is on the PC
  const f = await turnTo("pc");
  check(f.name === setup.pc.token, `the tracker is on ${PC}`, f);
  let p = await plant(`Mud sucks at every boot in the yard. It's ${FOE}'s turn now.`);
  if (p.error) { fail("1. a wrong reply is planted", p.error); return; }
  check(!!p.note && p.note.includes(`${PC}'s turn (a player's)`) && p.note.includes(`told the table ${FOE}'s turn`),
    "1. a reply that gives the foe the turn: the DM is told whose it is", p.note);
  if (p.note) {
    const shown = (await since(p.from)).findIndex((e) => String(e.text).includes(NOTE));
    const a = await answer(p.from + shown + 1, p.t, NOTE);
    const line = (a.prompt.match(/\[Tracker now: [^\]]*\]/) ?? [])[0] ?? null;
    info(`1. ${line}`);
    check(!!line?.startsWith(`[Tracker now: round ${f.round}, ${PC}'s turn (a player character`), "1. the DM's prompt has the tracker's line", line ?? (a.prompt.slice(-400) || "no DM prompt found"));
    info(`1. the DM: ${a.text}`);
    check(!!a.text && T.mismatch(a.text, f) === null && a.text.includes(FIRST) && !passesTurn(a.text), `1. the DM puts it right: ${FIRST}'s turn, and it is not passed`, a.text);
  }

  // 2. right words
  await quiet();
  p = await plant(`The rain comes on harder. It's ${PC}'s turn. What do you do?`);
  check(!p.error && !p.note, "2. a reply that is right brings the DM no line", p);

  // 3. nobody types: the quiet timer, now
  await quiet();
  const from = await count(), t = Date.now(), how = await post("/rolldesk", { mode: MODE, nudge: true });
  check(how?.nudge === "dm", "3. a silent fight's nudge goes to the DM, nobody asked whether it is quiet", how);
  const a = await answer(from, t, `The fight has stood on ${PC}'s turn for`);
  check(!!a.prompt, `3. it says the fight stands on ${PC}'s turn`, "no DM prompt says so");
  info(`3. the DM: ${a.text}`);
  check(a.text.includes(FIRST) && T.mismatch(a.text, f) === null && !passesTurn(a.text), `3. the DM asks ${FIRST}, and does not pass the turn`, a.text);

  // 4. a hidden foe's turn
  await quiet();
  const h = await turnTo("foe", true);
  check(h.name === FOE && h.turns[h.turn].hidden, "the tracker is on the hidden foe", h);
  p = await plant(`A plank creaks somewhere in the dark. It's ${PC}'s turn. What do you do?`);
  check(!p.error && !p.note, "4. on a hidden foe's turn the DM is told nothing of turns", p);
}

async function secondAction() {
  // 5. the foe's Action this Round is made: its second "> Attack:" is refused, and the DM's prompt has the tracker's word for it
  await quiet();
  await engineQuiet(false);      // the engine's own line to the DM is what this one is about
  await turnTo("foe");
  await inPage(async ({ foe }) => (await import("/modules/malus-narrator/fight.js")).noteActed(game.scenes.active, foe), { foe: setup.foe.token });
  await sleep(3000);
  const wounds = () => inPage((id) => game.scenes.active.tokens.find((t) => t.actorId === id)?.actor?.system.status.wounds.value ?? null, setup.pc.id);
  const had = await wounds(), from5 = await count(), t5 = Date.now();
  const p = await rz({ plant: `The yard goes quiet for a breath.\n\n> Attack: ${FOE} on ${PC}` });
  check(p?.ok, "5. the second attack is planted", p);
  const no = await until(async () => (await since(from5)).find((e) => String(e.text).includes("it has only the one")), 30000);
  check(!!no, "5. a foe's second Action in the Round is refused, and the DM hears why", (await since(from5)).map((e) => String(e.text).slice(0, 160)));
  const b = await answer(from5 + 1, t5, "it has only the one");
  info(`5. ${(b.prompt.match(/\[Tracker now: [^\]]*\]/) ?? [])[0] ?? "no tracker line"}`);
  check(b.prompt.includes("its Action this Round made"), "5. the DM's prompt says its Action is made", b.prompt.slice(-400) || "no DM prompt found");
  info(`5. the DM: ${b.text}`);
  check(await wounds() === had, "5. nobody was struck");
}

async function stopped() {
  await quiet();
  await engineQuiet(false);
  await turnTo("foe");
  await inPage(async () => { const c = game.combats.find((x) => x.getFlag("world", "fightTest")); await c.update({ round: c.round + 1 }); await window.__ft.sleep(1500); });
  await turnTo("foe");           // a new Round: its Action is there to be made
  const wounds = () => inPage((id) => game.scenes.active.tokens.find((t) => t.actorId === id)?.actor?.system.status.wounds.value ?? null, setup.pc.id);
  const had = await wounds(), from = await count(), t = Date.now();
  const p = await rz({ plant: `Boots splash across the yard.\n\n> Combat: next\n\n> Combat: next\n\n> Attack: ${FOE} on ${PC}\n\n> Combat: next` });
  check(p?.ok, "6. a reply with fight lines is planted", p);
  await until(async () => (await since(from)).find((e) => e.role === "dm"), 20000, 100);
  await post("/say", { mode: MODE, kind: "player", text: `[As ${PC}${setup.pc.player ? `, played by ${setup.pc.player}` : ""}] (DM, can we stop here for tonight?)` });
  const st = await state(MODE, 999999);
  check(Number(st.stopAt) * 1000 >= t, "6. the bridge says when a player asked to stop", st.stopAt);
  const said = "The table asked to stop, so these lines of yours were not played";
  const note = await until(async () => (await since(from)).find((e) => String(e.text).includes(said)), 60000);
  check(!!note && String(note.text).includes(`> Attack: ${FOE} on ${PC}`), "6. what was left of the reply is dropped, and the DM is told", note?.text ?? (await since(from)).map((e) => String(e.text).slice(0, 160)));
  await quiet(20);
  const dm = (await since(from)).filter((e) => e.role === "dm").slice(1).map((e) => e.text).join("\n\n");
  info(`6. the DM: ${dm}`);
  const blows = (await inPage(async (at) => game.messages.filter((m) => m.type === "handler" && m.timestamp >= at).length, t));
  check(blows === 0 && await wounds() === had, "6. no attack was made and nobody was struck", { blows, had });
  check(await inPage(async () => !!game.combats.find((x) => x.getFlag("world", "fightTest"))), "6. the fight is still on the tracker, for next time", dm);
  check(!!dm && !/^\s*>\s*(?:Attack|Combat:\s*next)/im.test(dm), "6. the DM answers the player and plays nothing more", dm);
  // the quiet timer, now: a stopped table's nudge, not the one that has the foe's turn played
  const n = await count(), tn = Date.now(), how = await post("/rolldesk", { mode: MODE, nudge: true });
  check(how?.nudge === "dm", "6. the quiet timer after the stop goes to the DM", how);
  const turn = await until(() => dmTurns(tn - 1000).find((x) => x.prompt.includes("A player asked to stop or pause")), 90000, 2000);
  check(!!turn && !turn.prompt.includes("That turn is yours"), "6. and does not tell it to play the foe's turn", turn?.prompt?.slice(-500) ?? "no such DM prompt found");
  await quiet(15);
  const more = (await since(n)).filter((e) => e.role === "dm").map((e) => e.text).join("\n\n");
  info(`6. the DM: ${more || "(nothing)"}`);
  check(!/^\s*>\s*(?:Attack|Combat)/im.test(more) && await wounds() === had, "6. the DM plays nothing on, and nobody was struck", more);
}

async function xpSaid() {
  await quiet();
  const gate = (v, seconds) => post("/do", { mode: MODE, set: { sandbox_awards: v }, seconds }), aside = () => post("/awards", { mode: MODE, op: "aside" });
  await aside().catch(() => null);                 // a left-over proposal of an earlier run
  try {
    // the DM says the sentence itself: asked about a planted one, it answered (rightly, for its own conversation) that it had said none
    const say = (text) => post("/say", { mode: MODE, kind: "player", text: `[As ${PC}${setup.pc.player ? `, played by ${setup.pc.player}` : ""}] ${text}` });
    await say("I share my bread with the guard at the gate and thank him for his help tonight.");
    await quiet(15);
    const from = await count(), t = Date.now();
    await say("(DM, that was the last of it for tonight, we are all done. Please close with this one sentence to the table and nothing else: \"Tonight's XP is with Dustin for his OK.\")");
    // his OK is asked from here on: with the switch on before, that prompt names xp.md, and the DM wrote its lines unasked
    check(await until(async () => (await state(MODE, 999999)).status !== "ready", 20000, 100), "7. the DM is answering");   // (busy is true from the queue on, before the prompt is made)
    await gate("ask", 900);
    const claim = await until(async () => (await since(from)).find((e) => e.role === "dm"), 90000);
    check(/XP is with Dustin/i.test(claim?.text ?? ""), "7. the DM tells the table that the XP is with Dustin", claim?.text ?? "no reply");
    const rows = await until(async () => { const v = await get(`/awards?mode=${MODE}`); return v.rows?.length ? v.rows : null; }, 3 * 60000, 2000);
    check(!!rows, "7. the DM is asked for the lines it left out, and writes them: they wait on the card", rows ?? (await since(from)).map((e) => String(e.text).slice(0, 200)));
    for (const r of rows ?? []) info(`7. ${r.pc}, ${r.kind} +${r.amount}: ${r.reason}`);
    await quiet();
    const turn = dmTurns(t - 1000).find((x) => x.prompt.includes("you wrote no xp line"));
    if (rows && !turn) info("7. it wrote them of its own accord: nothing was left to ask for, so the request itself was not tried");
    else check(!!turn, "7. in a short turn of its own, which says why", turn?.prompt?.slice(0, 400) ?? "no such DM prompt found");
    info(`7. the DM to the table: ${(await since(from)).filter((e) => e.role === "dm").slice(1).map((e) => e.text).join("\n\n") || "(nothing)"}`);
  } finally {
    const back = await aside().catch((e) => ({ error: e.message }));
    check(back?.ok, "7. the test's proposal is moved aside", back);
    await gate("now", 0).catch(() => null);
  }
}

const held = await rz({ set: "cut", seconds: 1800 });      // a reply can be planted only while the sandbox's check is on
try {
  if (!held?.ok) fail("0. the sandbox's Rule Zero check is on for the planted replies", held);
  else {
    const only = ["--second", "--stop", "--xp"].find((x) => process.argv.includes(x));
    if (!only) await checks();
    if (!only || only === "--second") {
      if (engine.user === "Claude") await secondAction();
      else info(`5. left out: which foe has acted is kept in the table's own window, ${engine.user}'s, and this test can write it in the hidden login's alone`);
    }
    if (!only || only === "--stop") await stopped();
    if (!only || only === "--xp") await xpSaid();
  }
} catch (e) { fail("the test ran to its end", e.stack); }

// ---------- 8. back to the start ----------
await rz({ set: "off", seconds: 0 }).catch((e) => fail("8. the sandbox's own switch is back", e.message));
await quiet(20);
await engineQuiet(false);
await backToStart(prevScene, { keep: KEEP });
const after = await campaign();
check(JSON.stringify(after) === JSON.stringify(before), "8. the campaign's characters are as they were");
finish();
