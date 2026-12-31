// The owner's seat (issue #168, brief project-files/briefs/one-window-player.md): the game is played and kept from one
// player's window, with no Gamemaster window open. The real test in Foundry, for the PC step.
//
//   node dm-kit/build-test/owners-seat/test-owners-seat.mjs                 parts 0 to 9 (about 15 minutes)
//   node dm-kit/build-test/owners-seat/test-owners-seat.mjs --no-tutorial   without part 9, the tutorial's start and end
//   node dm-kit/build-test/owners-seat/test-owners-seat.mjs --practice      part 10 alone: a short practice night started
//                                                                           and stopped from the seat (real stand-ins; ~15 min)
//
// Needs: Foundry up with the Malus world and the test sandbox, the hidden Claude login, the DM bridge, no player and NO
// Gamemaster window in, the push deployed. Run it from the clone's top folder, after probe-music.mjs. It backs the world up
// first, plays no music and spends no DM turn (parts 0 to 9): the sandbox DM is held off by the bridge's own test switch.
// The seat is a sandbox copy's player login that is not one of the table's own: the bridge is told for the test alone, in
// memory, that it is (POST /seat-test {owners}, five minutes at a time). hand-config.json is never written.
//   0  the table; which logins are the table's own now (the setting "PC played from the GM login")
//   1  that login as a plain player: no owner's button, no card, no line
//   2  listed as the owner's: the four buttons come by themselves within 15 seconds
//   3  Ready? opens a ready check; Tone sets the sandbox's line and clears it; Practice night is asked how it stands
//   4  a sandbox XP proposal shows its card on the seat, and its Approve lands on the sheet
//   5  a health line reaches the seat; a story line only as a count
//   6  another login's private words to the DM never reach the seat
//   7  "> Combat: start", "next" and "end" in a DM reply run once each, in the hidden login's window
//   8  the hidden login's Edge is closed: the bridge brings it back within 2 minutes; the ready check pressed and the
//      "> Combat: start" written meanwhile are done once it is the table again, and the table reads one line
//   9  the tutorial starts and ends from the seat
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { FOE, install, sleep, fail, info, check, finish, ev, inPage, ready, reloadClaude, setupFight, backToStart } from "../fight-engine/fight-lib.mjs";
import { get, post, state } from "../fresh-conversation/lib.mjs";
import { playerWindow } from "../player-window.mjs";
import { browserClose } from "../../panel/login-edge.mjs";

const { findGamePage, evaluate, CDP_PORT } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const MODE = "tutorial", PRACTICE = process.argv.includes("--practice"), TUTORIAL = !process.argv.includes("--no-tutorial");
const TAG = `seat${Date.now().toString(36)}`, MOD = "/modules/malus-narrator";
const BUTTONS = ["readybtn", "tonebtn", "practicebtn", "tutbtn"];
async function until(fn, ms, step = 500) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(step)) { try { const v = await fn(); if (v) return v; } catch { /* asked again */ } }
  return null;
}
const now = async (mode = MODE) => state(mode, 999999);
const all = async () => (await state(MODE, 0)).history;

// ---------- 0. the table ----------
const { s: s0, prevScene } = await ready();
const his = s0.gms.filter((n) => n !== "Claude");
if (his.length) { console.log(`FAIL no Gamemaster window may be open (${his.join(", ")} is in): the seat is only the owner's while none is`); process.exit(1); }
const bridgeUp = await get("/login-watch").catch(() => null);
if (!bridgeUp) { console.log("FAIL the bridge does not run this build (GET /login-watch): node dm-kit/build-test/resume-rule/restart-bridge.mjs"); process.exit(1); }
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "0. the world is backed up before anything changes", bk);
} catch (e) { console.log(`FAIL world backup: ${e.message}`); process.exit(1); }
const cast = await inPage(async (MOD) => {
  const P = await import(`${MOD}/party.js`);
  const copyOf = (u) => game.actors.find((a) => a.type === "character" && a.getFlag("world", "tutorialCopy") && !a.getFlag("world", "buildBin") && a.testUserPermission(u, "OWNER"));
  const players = game.users.filter((u) => !u.isGM).map((u) => ({ id: u.id, name: u.name, seat: P.ownSeat(u), copy: copyOf(u)?.name ?? null, practice: !!u.getFlag("world", "practice") }));
  const plain = players.filter((p) => p.copy && !p.seat && !p.practice);
  return { players, gmPlays: P.gmPC?.()?.name ?? null, seat: plain[0] ?? null, other: plain[1] ?? players.find((p) => p.id !== plain[0]?.id && !p.practice) ?? null };
}, MOD);
info(`0. the PC played from the Gamemaster login: ${cast.gmPlays ?? "none"}; the table's own player logins: ${cast.players.filter((p) => p.seat).map((p) => p.name).join(", ") || "none"}`);
check(cast.players.some((p) => p.seat), "0. a player login of the owner's is there already (without one, the owner has no seat)", cast);
if (!cast.seat || !cast.other) { fail("0. a plain player login with a sandbox copy, and another login beside it", cast); finish(); }
info(`0. the seat for this test: ${cast.seat.name}; the other login: ${cast.other.name}`);

const P = playerWindow({ port: 9355, ready: "!!globalThis.MalusTable?.state().in && !!globalThis.MalusReady && !!globalThis.MalusAwards && !!document.querySelector('#malus-dm')" });
// that login listed as the owner's: five minutes at a time, so a run that dies leaves nothing behind for long
let listing = null;
function own(on) {
  clearInterval(listing);
  const say = () => post("/seat-test", { owners: on ? [cast.seat.id] : [], seconds: on ? 300 : 0 });
  if (on) { listing = setInterval(() => say().catch(() => null), 120000); listing.unref(); }
  return say();
}
const buttons = () => P.run((names) => names.filter((n) => { const b = document.querySelector(`#malus-dm .mdm-${n}`); return b && !b.hidden; }), BUTTONS);
const click = (sel) => P.run((sel) => { const b = document.querySelector(sel); b?.click(); return !!b; }, sel);
// what this window shows of the DM's conversation: its log and the line under the panel
const shows = () => P.run(() => `${document.querySelector("#malus-dm .mdm-log")?.innerText ?? ""}\n${document.querySelector("#malus-dm .mdm-seat")?.innerText ?? ""}`);
const cancelReady = () => post("/ready", { op: "cancel", mode: MODE, by: "build test" }).catch(() => null);
let fight = null, toneWas = null;

try {
  if (PRACTICE) await practiceNight(); else await parts();
} catch (e) { fail("the run stopped", String(e?.stack ?? e)); }

// ---------- the end, whatever happened ----------
for (const f of [cancelReady, () => own(false), () => post("/do", { mode: MODE, set: { sandbox_awards: "now" }, seconds: 0 }),
  () => P.close(), async () => { if (!(await ev("!!window.__ft", 5000).catch(() => false))) await pageAgain(); }, () => fight && backToStart(prevScene), () => post("/awards", { mode: MODE, op: "aside" }),
  () => !PRACTICE && post("/digest", { mode: MODE, clear: true }), () => !PRACTICE && post("/new", { mode: MODE }), () => !PRACTICE && post("/dm-stopped", { mode: MODE, fail: null })])
  await Promise.resolve().then(f).catch((e) => info(`tidying up: ${e.message}`));
if (!PRACTICE) check(!(await get(`/tone?mode=${MODE}`)).tone || !!toneWas, "nothing of the test is left in the sandbox's Tone");
finish();

// the hidden login's page as it is now, for ev and inPage (after part 8 it is another one)
async function pageAgain() {
  for (let i = 0; i < 2 && !(await reloadClaude()); i++) info("the hidden login is still out: waiting for it");
  await inPage(install);
}
// the bridge's switch lasts ten minutes
function holdTheDM() { return post("/dm-stopped", { mode: MODE, fail: "offline" }); }

async function parts() {
  fight = await setupFight({ tracker: false });
  if (fight.error) { const why = fight.error; fight = null; fail("0. the sandbox's hub is ready for a fight", why); return; }
  const stopped = await holdTheDM();
  check(stopped.ok, "0. the sandbox DM is held off for the test (no turn is spent)", stopped);
  toneWas = (await get(`/tone?mode=${MODE}`)).tone ?? null;

  // ---------- 1. a plain player ----------
  await own(false);
  await P.open(cast.seat.name);
  await sleep(6000);
  check((await buttons()).length === 0, `1. ${cast.seat.name} as a plain player has none of the owner's buttons`, await buttons());

  // ---------- 2. the owner's seat ----------
  check((await own(true)).ok, "2. the bridge takes that login as the owner's for this test");
  const four = await until(async () => (await buttons()).length === 4, 15000);
  check(!!four, "2. the four buttons came by themselves", await buttons());

  // ---------- 3. what they do ----------
  await cancelReady();
  await click("#malus-dm .mdm-readybtn");
  const opened = await until(async () => { const r = (await now()).ready; return r?.open ? r : null; }, 20000);
  check(!!opened, "3. Ready? opens a ready check through the table's window", (await now()).ready);
  await cancelReady();
  if (toneWas) info("3. the sandbox has a Tone line of the owner's: the Tone button is not pressed");
  else {
    const line = `PC test ${TAG}`;
    const dialog = (action) => until(() => P.run(({ line, action }) => {
      const box = document.querySelector('dialog input[name="tone"], .application input[name="tone"]'), at = box?.closest("dialog, .application");
      const b = at?.querySelector(`button[data-action="${action}"]`);
      if (!b) return false;
      if (action === "set") box.value = line;
      b.click();
      return true;
    }, { line, action }), 10000);
    await click("#malus-dm .mdm-tonebtn");
    const pressed = await dialog("set");
    const set = await until(async () => { const t = (await get(`/tone?mode=${MODE}`)).tone; return t?.text === line ? t : null; }, 8000);
    check(pressed && set?.by === cast.seat.name, `3. Tone sets the sandbox's line, and says who did`, { pressed, set });
    await click("#malus-dm .mdm-tonebtn");
    await dialog("clear");
    check(!!(await until(async () => !(await get(`/tone?mode=${MODE}`)).tone, 8000)), "3. and clears it");
  }
  const how = await P.run(async (MOD) => (await import(`${MOD}/owner.js`)).ownerDo("practice", { op: "status" }, { what: "the practice night" }), MOD);
  check(how?.ok && "state" in how, "3. Practice night is answered through the table's window", how);

  // ---------- 4. the XP card ----------
  await post("/awards", { mode: MODE, op: "aside" }).catch(() => null);
  await post("/do", { mode: MODE, set: { sandbox_awards: "ask" }, seconds: 1200 });
  const xpOf = () => inPage((id) => Number(game.actors.get(id).system.details.experience.total), fight.pc.id);
  const xp = await xpOf(), first = fight.pc.name.replace(/\s*\(tutorial\)\s*$/i, "").split(/\s+/)[0];
  const asked = await post("/do", { mode: MODE, lines: [`> Do: xp ${first}, +25, the session: ${TAG}`] });
  check(/^held/.test(asked.results?.[0]?.result ?? ""), "4. a sandbox XP line is held for the owner's OK", asked.results);
  const card = await until(() => P.run(() => MalusAwards.view()?.text ?? null), 20000);
  check(!!card && card.includes(TAG), "4. its card shows on the seat", card);
  await click('#malus-awards button[data-act="approve"]');
  const after = await until(async () => ((await xpOf()) === xp + 25 ? xp + 25 : null), 20000);
  check(!!after, `4. Approve on the seat puts it on the sheet (${xp} -> ${await xpOf()})`);

  // ---------- 5. health and story ----------
  await post("/seat-test", { line: "health" });
  await post("/seat-test", { line: "story", text: `zebra${TAG} in the cellar` });
  const seen = await until(async () => { const t = await shows(); return /table hand has made its/.test(t) && /kept from you because/.test(t) ? t : null; }, 15000);
  check(!!seen, "5. a health line reaches the seat, and of a story line that there is one", await shows());
  check(!(await P.run((x) => document.body.innerText.includes(x), `zebra${TAG}`)), "5. never what the story line says");

  // ---------- 6. another's private words ----------
  const secret = `marmot${TAG}`;
  await post("/say", { mode: MODE, kind: "whisper", in_log: true, user_id: cast.other.id, pc: cast.other.copy ?? cast.other.name, from: cast.other.name, text: `PC test ${secret}` });
  const held = await until(async () => (await all()).some((e) => String(e.text).includes(secret)), 10000);
  await sleep(6000);
  check(!!held && !(await P.run((x) => document.body.innerText.includes(x), secret)), `6. ${cast.other.name}'s private words to the DM do not reach the seat`, { held });

  // ---------- 7. the DM's Combat lines, run by the hidden login ----------
  await holdTheDM();
  const fightNow = () => inPage(() => { const c = game.combats.find((c) => c.scene?.id === window.__ft.hub()?.id && c.combatants.size);
    return c ? { started: c.started, round: c.round, turn: c.turn, id: c.combatant?.id ?? null, names: c.combatants.map((x) => x.name) } : null; });
  // the armed copy by its token's name: it joins whoever's it is (the seat of this test is another login's)
  const START = `> Combat: start ${FOE}, ${fight.pc.token}`;
  await post("/seat-test", { line: "dm", text: `PC test ${TAG}: steel is drawn.\n\n${START}` });
  const on = await until(async () => { const c = await fightNow(); return c?.started ? c : null; }, 30000);
  check(!!on && on.names.includes(FOE) && on.names.length > 1, `7. "${START}" starts the fight in the hidden login's window`, on);
  await sleep(5000);
  // from the foe's turn: a PC's is left only on its player's word (#110)
  await inPage(async (FOE) => { const c = game.combats.find((c) => c.scene?.id === window.__ft.hub()?.id && c.combatants.size); await c?.update({ turn: c.turns.findIndex((x) => x.name === FOE) }); return true; }, FOE);
  await sleep(1500);
  const one = await fightNow();
  await post("/seat-test", { line: "dm", text: `PC test ${TAG}: the next one.\n\n> Combat: next` });
  const moved = await until(async () => { const c = await fightNow(); return c && c.id !== one?.id ? c : null; }, 30000);
  await sleep(6000);
  const still = await fightNow();
  check(!!moved && still?.id === moved.id, `7. "> Combat: next" passes the turn, once`, { from: one, to: moved, then: still });
  await post("/seat-test", { line: "dm", text: `PC test ${TAG}: it is over.\n\n> Combat: end` });
  check(!!(await until(async () => !(await fightNow())?.started, 30000)), `7. "> Combat: end" ends it`, await fightNow());

  // ---------- 8. the hidden login gone ----------
  await cancelReady();
  const starts = (await get("/login-watch")).starts, t0 = Date.now(), since = () => Math.round((Date.now() - t0) / 1000);
  check(await browserClose(CDP_PORT), "8. the hidden login's Edge is closed by the test");
  await sleep(1500);
  info(`8. the seat's window without a table: ${await P.run(() => (game.users.activeGM ? "Foundry still names a Gamemaster" : "no Gamemaster is in"))}`);
  await click("#malus-dm .mdm-readybtn");                       // it waits the whole time: three minutes at most (table.js)
  await post("/seat-test", { line: "dm", text: `PC test ${TAG}: again.\n\n${START}` });
  await until(async () => (await get("/login-watch")).starts > starts, 100000, 1000);
  const w = await get("/login-watch");
  check(w.starts === starts + 1, `8. the bridge started the hidden login again after ${since()} s`, w);
  const hidden = (what, ms) => until(async () => { const { page } = await findGamePage(); return page && evaluate(page, what, 5000); }, ms, 1000);
  const back = await hidden("!!globalThis.game?.ready && game.user.name === 'Claude'", 120000 - (Date.now() - t0));
  check(!!back, `8. it is back in the world after ${since()} s (within 2 minutes)`);
  const table = await hidden("!!globalThis.MalusTable?.state().me", 60000);
  check(!!table, `8. and is the table again after ${since()} s`);
  const through = await until(async () => { const r = (await now()).ready; return r?.open ? r : null; }, 30000);
  check(!!through, "8. the ready check pressed while no window was the table went through", (await now()).ready);
  await cancelReady();
  await pageAgain();
  const late = await until(async () => { const c = await fightNow(); return c?.started ? c : null; }, 30000);
  check(!!late, `8. "> Combat: start" written meanwhile starts the fight`, late);
  await post("/seat-test", { line: "dm", text: `PC test ${TAG}: over again.\n\n> Combat: end` });
  await until(async () => !(await fightNow())?.started, 30000);
  const told = await until(() => inPage(() => game.messages.contents.slice(-30).filter((m) => /table's window was gone for a moment/.test(m.content)).length), 45000, 2000);
  await sleep(15000);
  const lines = await inPage(() => game.messages.contents.slice(-30).filter((m) => /table's window was gone for a moment/.test(m.content)).length);
  check(!!told && lines === 1, "8. the table reads one line that it is back", lines);

  // ---------- 9. the tutorial ----------
  if (!TUTORIAL) return info("9. the tutorial's start and end were left out (--no-tutorial)");
  await holdTheDM();
  await backToStart(prevScene);
  fight = null;
  const press = (op) => P.run(async ({ MOD, op }) => (await import(`${MOD}/owner.js`)).ownerDo("tutorial", { op }, { what: `the tutorial's ${op}` }), { MOD, op }, 330000);
  const begun = await press("start");
  check(begun?.ok && (await get("/tutorial")).running === true, "9. the tutorial starts from the seat", begun);
  const ended = await press("end");
  check(ended?.ok && (await get("/tutorial")).running !== true, "9. and ends from it", ended);
  await inPage(async (id) => { if (id && game.scenes.active?.id !== id) await game.scenes.get(id)?.activate(); return true; }, prevScene?.id ?? null);
}

// ---------- 10. a short practice night from the seat ----------
async function practiceNight() {
  await own(true);
  await P.open(cast.seat.name);
  const night = (m) => P.run(async ({ MOD, m }) => (await import(`${MOD}/owner.js`)).ownerDo("practice", m, { what: "the practice night" }), { MOD, m }, 60000);
  const hub = await inPage(() => !!game.scenes.active?.getFlag("world", "tutorial"));
  if (!hub) info("10. the table is not on a sandbox scene: the button would be hidden, the press is made all the same");
  const began = await night({ start: true });
  check(began?.ok, "10. Practice night starts from the seat", began);
  if (!began?.ok) return;
  const on = await until(async () => { const s = await get("/practice"); return s.refused?.why ? { refused: s.refused.why } : s.state === "on" && s.dm_turns >= 3 ? s : null; }, 15 * 60000, 5000);
  check(!!on && !on.refused, "10. it runs, three DM turns in, with the seat's own window left in", on ?? (await get("/practice")));
  info(`10. the seat's window meanwhile: ${JSON.stringify(await P.run(() => ({ in: !!game.ready, sound: ["globalPlaylistVolume", "globalAmbientVolume", "globalInterfaceVolume"].map((k) => game.settings.get("core", k)) })).catch((e) => e.message))}`);
  const s = await night({ stop: true });
  check(s?.ok, "10. and stops from it", s);
  const over = await until(async () => { const p = await get("/practice"); return p.state === "idle" && !p.windows ? p : null; }, 10 * 60000, 5000);
  check(!!over?.last, "10. the night ended and left its line", over ?? (await get("/practice")));
  if (over?.last) info(`10. ${JSON.stringify(over.last).slice(0, 400)}`);
}
