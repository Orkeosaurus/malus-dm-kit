// The practice night's slips (issue #138, brief project-files/briefs/die-another-day.md): the real test in Foundry, for the
// PC step. Run from the clone's top folder with Foundry up, no player in the game and no music, after the push is in, the
// bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs: it reads do_lines.py) and every GM window
// reloaded (reload-gm.mjs --if-stale):
//   node dm-kit/build-test/die-another-day/test-die-another-day.mjs            every check, then the sandbox reset
//   node dm-kit/build-test/die-another-day/test-die-another-day.mjs --keep     no sandbox reset at the end
// In the sandbox only: fight-lib's fight on the hub (a sandbox copy a player owns against "Test Bandit"), the copy's
// player in the game from a headless Edge (magic/pc-lib.mjs). The engine is quiet (its lines stay in Foundry, no DM turn)
// and its dice are set to miss, so nobody is hurt.
//   1  how far: beside a foe two squares wide the In view block, the roster and the DM Helper's status say "in reach"
//   2  one turn for all: a foe's "> Attack:" written while the tracker stands on the PC is refused, naming whose turn comes
//      first (#203 5), and moves it on only once that PC's player is done; "> Combat: next" onto the foe tells the DM it is
//      the foe's turn, to be played
//   3  Die Another Day by its line: a plain "fate -1" is refused in a fight; then the point, the Death wound and the dead
//      mark come off, the PC leaves the tracker, an attack and named harm at them are refused, a second point too, "> Combat:
//      add" leaves them out, the foe's sheet does not name them; "undo" gives the point back and lets them in again
//   4  How Did That Miss? by its line: the point and the Death wound off, the PC fights on though the tracker had them down;
//      "undo" gives the point back; a hit that waits to land is let go by it
//   5  the night 2026-12-25_2158 read again by today's checks: the PC struck after Die Another Day is a break; the Fear
//      item, the Cool test and the called attack are none
//   6  back to the start
// The practice hands (the defence popup, the pauses) are proved by a practice night, not here: the brief says which.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { F, sleep, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart } from "../fight-engine/fight-lib.mjs";
import { sameBuild, openPlayer, closePlayer, inPlayer, doLine } from "../magic/pc-lib.mjs";

const KEEP = process.argv.includes("--keep");
const J = (x) => JSON.stringify(x);
const MOD = path.resolve("dm-kit/voice/foundry-module/malus-narrator");
const buildOf = (f) => /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(MOD, f), "utf8"))?.[1] ?? null;

// ---------- 0. the table ----------
const { prevScene, st: engine } = await ready();
await sameBuild();
info(`the engine runs in the window of ${engine.user}`);
const runs = await inPage(() => ({ npc: globalThis.MalusNPC?.BUILD ?? null, fate: globalThis.MalusFate?.build ?? null, hands: globalThis.MalusHands?.build ?? null, practice: globalThis.MalusPractice?.build ?? null }));
for (const [k, f] of [["npc", "npc.js"], ["fate", "fate.js"], ["hands", "hands-engine.js"], ["practice", "practice-engine.js"]])
  check(runs[k] === buildOf(f), `0. this login runs ${f} as pushed`, runs[k]);
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "0. the world is backed up before the test changes anything", bk);
} catch (e) { console.log(`FAIL world backup: ${e.message}`); process.exit(1); }
const before = await campaign();
const fates = () => inPage(() => Object.fromEntries(game.actors.filter((a) => a.type === "character" && a.hasPlayerOwner && !a.getFlag("world", "tutorialCopy") && !a.getFlag("world", "tutorialOf")).map((a) => [a.id, a.system.status.fate.value])));
const fatesBefore = await fates();
const setup = await setupFight();
if (setup.error) { fail("0. set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const PC = setup.pc.token, FOE = setup.foe.name, ATTACK = `> Attack: ${FOE} on ${PC}`;
info(`the fight: ${PC} (played by ${setup.pc.player ?? "nobody"}) against ${FOE}, on ${setup.hub}`);
const ids = { combat: await inPage(() => game.combats.find((c) => c.getFlag("world", "fightTest"))?.id ?? null), pc: setup.pc.id, foe: setup.foe.token };

// ---------- the engine, quiet; one run of the DM's lines ----------
const quiet = (on) => ev(`(async () => { if (globalThis.MalusRoundEnd) MalusRoundEnd.quiet = ${on}; if (globalThis.MalusRounds) MalusRounds.hold = ${on}; await MalusFight.ask("force", []); return MalusFight.ask("quiet", ${on}); })()`, 20000);
const runState = () => ev(`MalusFight.ask("runState")`, 15000);
const linesSince = async (t0) => ((await ev(`MalusFight.ask("state")`, 15000)).lines ?? []).filter((l) => l.at >= t0).map((l) => String(l.text).replace(F.TAG, "").trim());
async function run(...lines) {
  const t0 = Date.now() - 200, was = await runState();
  await ev(`MalusFight.ask("run", ${J({ mode: "tutorial", orders: lines.map((line) => ({ k: line.match(/> (\w+)/)[1].toLowerCase(), line })) })})`, 15000);
  let st = null;
  for (let i = 0; i < 60; i++) {
    await sleep(1000);
    // a blow at the PC waits for their defence: their player takes it undefended (the foe's die is set to miss)
    await inPlayer(() => MalusFight.fightOffers().find((o) => o.label === "Don't defend")?.run().then(() => true) ?? false).catch(() => false);
    st = await runState();
    if (st.done > was.done) break;
  }
  if (!(st?.done > was.done)) fail(`the run of ${lines.join(" | ")} ended within a minute`, st);
  await sleep(1500);
  const out = await linesSince(t0);
  info(`${lines.join(" | ")} -> ${out.map((l) => l.split("\n")[0]).join(" || ") || "(no line)"}`);
  return out;
}
const miss = (n = 1) => ev(`MalusFight.ask("force", ${J(Array.from({ length: n }, () => ({ roll: 94 })))})`, 15000);   // a foe's blow that misses, never a Critical
const tracker = () => inPage(({ combat, pc }) => { const c = game.combats.get(combat);
  return { up: c?.combatant?.name ?? null, round: c?.round, on: !!c?.combatants.some((x) => x.actorId === pc) }; }, ids);
// the tracker on one of the two, long enough that the turn before is not counted with it (hands-engine.js CATCH_UP)
const turnTo = async (who) => { await inPage(async ({ combat, foe, who }) => { const c = game.combats.get(combat);
  const i = c.turns.findIndex((t) => (t.tokenId === foe) === (who === "foe")); if (c.turn !== i) await c.update({ turn: i }); return i; }, { ...ids, who }); await sleep(6500); };
const say = (text) => inPlayer(async (t) => { await ui.chat.processMessage(t); return true; }, text);
const copy = () => inPage(({ combat, pc }) => { const a = game.actors.get(pc), t = window.__ft.hub().tokens.find((x) => x.actorId === pc);
  return { fate: a.system.status.fate.value, dead: a.hasCondition("dead") ? 1 : 0, deaths: a.items.filter((i) => i.type === "critical" && /death/i.test(String(i.system.wounds?.value ?? ""))).length,
    out: MalusNPC.isOut(t), mark: game.combats.get(combat)?.getFlag("world", "malusOut")?.[t.id] ?? null }; }, ids);
// the copy as a killing blow leaves it: two Fate points to spend, a Critical Wound that is Death, the dead mark
const slay = () => inPage(async ({ pc }) => {
  const a = game.actors.get(pc);
  await a.update({ "system.status.fate.value": 2 });
  await a.createEmbeddedDocuments("Item", [{ name: "Test Death", type: "critical", system: { wounds: { value: "Death" }, location: { value: "Body", key: "body" } } }]);
  if (!a.hasCondition("dead")) await a.addCondition("dead");
  return true;
}, ids);

async function checks() {
  // ---------- 1. how far ----------
  const big = await inPage(async ({ foe, pc }) => {
    const hub = window.__ft.hub(), s = hub.grid.size, f = hub.tokens.get(foe), p = hub.tokens.find((t) => t.actorId === pc);
    const was = { x: f._source.x, y: f._source.y, width: f._source.width, height: f._source.height };
    const px = Math.round(p._source.x / s) * s, py = Math.round(p._source.y / s) * s, R = hub.dimensions.sceneRect;
    const free = (x, y) => x >= R.x && y >= R.y && x + 2 * s <= R.x + R.width && y + 2 * s <= R.y + R.height
      && !hub.tokens.some((o) => o.id !== f.id && o._source.x < x + 2 * s && o._source.x + o._source.width * s > x && o._source.y < y + 2 * s && o._source.y + o._source.height * s > y);
    for (const [x, y] of [[px + s, py], [px + s, py - s], [px - 2 * s, py], [px - 2 * s, py - s], [px, py + s], [px - s, py + s], [px, py - 2 * s], [px - s, py - 2 * s]]) {
      if (!free(x, y)) continue;
      await f.update({ x, y, width: 2, height: 2 }, { animate: false, malusStack: true });
      await window.__ft.sleep(1500);
      const n = hub.tokens.get(foe);
      if (!MalusNPC.inReach(n, p)) continue;                                   // a wall between: try the next side
      if (!MalusNPC.stateOf(n)?.doing) await MalusNPC.setState(hub, n.name, { doing: "waiting for the test" });
      const block = String(MalusView.block(MalusView.viewOf({ pc: "PC", player: null, actor: pc, scene: hub.id, seen: null })) ?? "");
      const helper = String(await game.macros.getName("DM Helper").execute({ args: { action: "status" } }) ?? "");
      const row = (t) => t.split("\n").find((l) => l.includes(n.name)) ?? "";
      return { was, middle: Math.round(MalusNPC.distYards(n, p) * 10) / 10, view: row(block), roster: MalusNPC.rosterOf(hub).entries.map((e) => e.line).find((l) => l.startsWith(n.name)) ?? "", status: row(helper) };
    }
    return { was, error: "no free side of the copy for a token two squares wide" };
  }, ids, 120000);
  if (big.error) fail("1. a foe two squares wide stands beside the PC", big.error);
  else {
    info(`1. ${big.middle} yd from middle to middle. View: ${big.view} Roster: ${big.roster} Status: ${big.status}`);
    check(/: in reach, \S+/.test(big.view), "1. the In view block says in reach", big.view);
    check(/in reach of /.test(big.roster), "1. the roster says in reach", big.roster);
    check(/in reach of /.test(big.status), "1. the DM Helper's status says in reach", big.status);
  }
  await inPage(async ({ foe, was }) => { await window.__ft.hub().tokens.get(foe).update(was, { animate: false, malusStack: true }); await window.__ft.sleep(1500); return true; }, { foe: ids.foe, was: big.was });

  // ---------- 2. one turn for all ----------
  await turnTo("pc");
  await miss(4);
  let t = await tracker();
  let lines = await run(ATTACK);
  let after = await tracker();
  check(t.up === after.up && after.up !== FOE, `2. with ${PC}'s player silent, the foe's attack leaves the turn theirs`, { before: t, after });
  check(lines.some((l) => l.includes(`${PC}'s turn comes first, and only their player ends it`)), "2. and is refused, naming whose turn comes first", lines);
  // (before #203 the foe struck out of turn here, and its Action was made when its turn came: no plain line can do that now)
  const said = `It is ${FOE}'s turn: play it.`;
  await turnTo("pc");
  await say("done");
  await sleep(2500);
  t = await tracker();
  if (t.up === FOE) info("2. the player's \"done\" moved the tracker by itself: the bare \"> Combat: next\" is not tried");
  else {
    lines = await run("> Combat: next");
    check((await tracker()).up === FOE, `2. "> Combat: next" after "done" reaches ${FOE}`, await tracker());
    check(lines.some((l) => l.includes(said)), `2. the DM is told "${said}"`, lines);
    check(!lines.some((l) => /Code told the blows/.test(l)), "2. no word of blows that never were", lines);
  }
  await turnTo("pc");
  await inPlayer(async (id) => { const a = game.actors.get(id), t = await a.setupSkill("Perception", { skipDialog: true, fields: { rollMode: "publicroll" } }); await t.roll(); return true; }, ids.pc);
  await sleep(2500);
  await miss(4);
  t = await tracker();
  await run(ATTACK);
  after = await tracker();
  info(`2. after ${PC}'s roll: ${J(t)} -> ${J(after)}`);
  check(t.up !== FOE && after.up === FOE, "2. with the PC's Action rolled, the foe's attack takes the tracker on to the foe", { before: t, after });

  // ---------- 3. Die Another Day ----------
  await slay();
  let c = await copy();
  check(c.fate === 2 && c.dead === 1 && c.deaths === 1, "3. the copy is dead by a Critical Wound, with 2 Fate", c);
  let r = await doLine(`> Do: sheet ${PC}, fate -1`);
  check(/another day/.test(r) && /missed/.test(r) && (await copy()).fate === 2, "3. a plain \"fate -1\" in a fight is refused, both options named", r);
  r = await doLine(`> Do: fate ${PC}, another day`);
  info(`3. ${r}`);
  await sleep(1500);
  c = await copy();
  t = await tracker();
  check(/^ok/.test(r) && c.fate === 1 && c.dead === 0 && c.deaths === 0, "3. one Fate point, the dead mark and the Death wound are off the sheet", { r, c });
  check(c.out && !t.on, "3. the PC is off the tracker and out of this encounter", { c, t });
  lines = await run(`${ATTACK}, extra`);                                     // its Action is made by now: without "extra" that alone refuses it (#141)
  check(lines.some((l) => /did nothing/.test(l) && /out of this encounter by Die Another Day/.test(l)), "3. an attack at them is refused, with why", lines);
  const hurt = await inPage((id) => game.actors.get(id).system.status.wounds.value, ids.pc);
  lines = await run(`> Damage: ${PC}, 9`);
  check(lines.some((l) => /did nothing/.test(l)) && (await inPage((id) => game.actors.get(id).system.status.wounds.value, ids.pc)) === hurt, "3. named harm at them is refused, no Wound lost", lines);
  r = await doLine(`> Do: sheet ${PC}, fate -1`);
  check(/out of this encounter already/.test(r) && (await copy()).fate === 1, "3. and no second Fate point is taken", r);
  lines = await run(`> Combat: add ${PC}`);
  check(!(await tracker()).on, `3. "> Combat: add ${PC}" leaves them out`, lines);
  const sheet = (await ev(`MalusFight.ask("look", ${J({ target: FOE })})`, 20000)).sheet ?? "";
  check(!sheet.includes(PC.split(/\s*\(/)[0].trim()), "3. the foe's turn sheet does not name them", sheet);
  r = await doLine(`> Do: fate ${PC}, undo`);
  c = await copy();
  check(/^ok/.test(r) && c.fate === 2 && !c.out, "3. undo: the point is back and they may fight again", { r, c });
  await run(`> Combat: add ${PC}`);
  check((await tracker()).on, "3. and \"> Combat: add\" puts them on the tracker", await tracker());

  // ---------- 4. How Did That Miss? ----------
  await slay();
  const downed = () => inPage(({ combat, pc }) => !!game.combats.get(combat).combatants.find((x) => x.actorId === pc)?.defeated, ids);
  await run(`> Combat: defeated ${PC}`);
  const wasDown = await downed();
  r = await doLine(`> Do: fate ${PC}, missed`);
  info(`4. ${r}`);
  await sleep(1500);
  c = await copy();
  t = await tracker();
  check(/^ok/.test(r) && c.fate === 1 && c.dead === 0 && c.deaths === 0 && !c.out && t.on, "4. the point and the Death wound are off, the PC is in the fight", { r, c, t });
  check(wasDown && !(await downed()), "4. and no longer down on the tracker", { wasDown });
  r = await doLine(`> Do: fate ${PC}, undo`);
  check(/^ok/.test(r) && (await copy()).fate === 2, "4. undo: the point is back", r);
  // a hit that waits: the foe's blow lands on an undefended PC with a Fortune point to think of, and the line comes first
  const full = await inPage(async (id) => { const a = game.actors.get(id); await a.update({ "system.status.fortune.value": 1, "system.status.wounds.value": a.system.status.wounds.max }); return a.system.status.wounds.max; }, ids.pc);
  await turnTo("foe");
  await ev(`MalusFight.ask("force", ${J([{ roll: 4, hitloc: 50 }])})`, 15000);
  await ev(`MalusFight.ask("attack", ${J({ line: ATTACK, mode: "tutorial" })})`, 30000);
  let held = false;
  for (let i = 0; i < 20 && !held; i++) {
    await sleep(500);
    held = await inPlayer(async () => { const o = MalusFight.fightOffers(); const no = o.find((x) => x.label === "Don't defend"); if (no) await no.run(); return o.some((x) => /take it now/.test(x.label)); }).catch(() => false);
  }
  if (!held) fail("4. a hit on the PC waits for their Fortune", held);
  else {
    r = await doLine(`> Do: fate ${PC}, missed`);
    await sleep(35000);      // past the hit's own 30 seconds
    c = await copy();
    const w = await inPage((id) => game.actors.get(id).system.status.wounds.value, ids.pc);
    check(/still waiting to land is gone/.test(r) && w === full && c.fate === 1, "4. the waiting hit is let go: no Wound lost, one Fate point", { r, w, full, c });
  }
}

try {
  await quiet(true);
  await openPlayer(setup.pc.player);
  await inPlayer(() => globalThis.MalusChatLines?.dry?.(true) ?? null);       // the player's typed lines reach no DM
  await checks();
} catch (e) { fail("the checks ran to their end", e?.stack ?? e?.message ?? String(e)); }
finally {
  await quiet(false).catch(() => info("WARNING: the engine may still be quiet or hold set dice: reload its window (F5)"));
  await closePlayer();
}

// ---------- 5. the night read again ----------
{
  const night = path.resolve("dm-kit/panel/logs/practice/2026-12-25_2158");
  if (!fs.existsSync(night)) fail("5. the night's records are on the PC", night);
  else {
    const p = spawnSync(process.platform === "win32" ? "python" : "python3", ["practice_checks.py", night], { cwd: path.resolve("dm-kit/panel"), encoding: "utf8", timeout: 120000 });
    if (p.status !== 0) fail("5. practice_checks.py ran", String(p.stderr ?? "").slice(0, 400));
    const rows = String(p.stdout ?? "").split(/\r?\n/).filter(Boolean).map((l) => l.split("\t")).filter((x) => x[2] === "break");
    for (const [label, chk, , what] of rows) info(`5. ${label}: ${chk}: ${what}`);
    check(rows.some((x) => x[1] === "fate-out"), "5. the PC struck after Die Another Day is a break", rows);
    check(!rows.some((x) => /Fear Extended Test|Cool roll|Melee \(Basic\) roll/.test(x[3])), "5. code's Fear item, the Cool test and the called attack are none", rows);
  }
}

// ---------- 6. back to the start ----------
await backToStart(prevScene, { keep: KEEP });
const now = await campaign();
const moved = before.filter((b) => { const n = now.find((x) => x.id === b.id); return !n || n.wounds !== b.wounds || n.adv !== b.adv || n.items !== b.items; });
const fatesNow = await fates();
check(Object.keys(fatesBefore).every((id) => fatesNow[id] === fatesBefore[id]), "6. and so is their Fate", fatesNow);
check(!moved.length, "6. the campaign's PCs are untouched (Wounds, Advantage, items as before)", moved.map((b) => b.name));
finish();
