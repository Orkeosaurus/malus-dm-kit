// The fresh conversations build's other PC checks (2026-11-20, brief project-files/briefs/dm-fresh-conversations.md,
// PC checks 3 to 5). Run from the clone's top folder, with no player in the game, after quiz.mjs (it needs a
// sandbox conversation) and with the bridge running the pushed bridge.py:
//   node dm-kit/build-test/fresh-conversation/test-fresh.mjs                    checks 3, 4 and 5 (about 15 minutes)
//   node dm-kit/build-test/fresh-conversation/test-fresh.mjs --only fight,fail  some of them (fight, fail, nudge)
//   add --reload to reload the hidden Claude login first (it then runs the pushed watch.js)
// 3. A fight is safe: it starts a combat on the active sandbox scene through the hidden Claude login (no DM turn,
//    one hidden combatant), asks for a refresh, and checks that nothing happens for a minute; then it deletes that
//    combat and checks the refresh then goes through. Two real DM turns (the handover and the start-up).
// 4. A failed handover is harmless: it moves the sandbox's note to panel\logs and puts an empty folder at its path
//    (the test's own switch: the DM cannot write the note), asks for a refresh, and checks that the conversation is
//    untouched and answers the next message as before. Then it removes that empty folder (never a recursive delete)
//    and puts the note back. Two real DM turns.
// 5. The nudge fix: with the table on one mode's scene and the other mode's conversation live, ten minutes of quiet
//    give that other conversation no turn. Its ideal case is the campaign conversation live while the table is in the
//    sandbox; when the campaign has not been played in the last two hours it checks the mirror case instead (the
//    table on a campaign scene, the sandbox conversation live): the scene it started on, else "GM Screen (player
//    side)". It first starts the quiet conversation's nudge timer with one stand-in table event (an earlier nudge
//    may have spent it), and afterwards clears each digest that held nothing before. No DM turn is expected:
//    node dm-kit/build-test/fresh-conversation/test-fresh.mjs --only nudge   (about 11 minutes)
// The table is put back on the scene it started on. Prints PASS / FAIL / INFO lines; exits 1 if any check failed.
import fs from "node:fs";
import path from "node:path";
import {
  NOTE, PANEL, MODE, sleep, pass, fail, info, check, done, post, state, refreshStatus, play, nextRefresh, usageLines,
  preflight, cast, activate, TABLE, foundry,
} from "./lib.mjs";

const only = (() => { const i = process.argv.indexOf("--only"); return i < 0 ? null : process.argv[i + 1].split(","); })();
const want = (name) => !only || only.includes(name);

let { f, table } = await preflight();
if (process.argv.includes("--reload")) {
  info("reloading the hidden Claude login (its Foundry tools drop for about 20 s)");
  const was = await f.ev("performance.timeOrigin", 5000).catch(() => null);
  await f.ev("setTimeout(() => location.reload(), 100), 'reloading'", 5000).catch(() => {});
  for (let i = 0; i < 60; i++) {
    await sleep(1500);
    const g = await foundry();
    if (!g.ev) continue;
    const r = await g.ev("(() => ({ o: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in }))()", 5000).catch(() => null);
    if (r && r.o !== was && r.ready) { f = g; await sleep(8000); break; }
  }
  table = await f.ev(TABLE);
}
const { a: A } = cast(table);
if (!A) { fail("0. a player login owns a PC"); done(); }
const start = table.active;
const toSandbox = async () => {
  const t = await f.ev(TABLE);
  if (t.active?.sandbox) return true;
  if (!t.hub) return false;
  await activate(f, t.hub);
  await sleep(20000);
  return true;
};
const restore = async () => {
  const t = await f.ev(TABLE);
  if (start && t.active?.id !== start.id) { await activate(f, start.id); info(`the table is back on "${start.name}"`); }
};
const st0 = await state();
if (!st0.session) { fail("0. the sandbox has a conversation (run quiz.mjs first)"); done(); }

// ---------- 3. a fight is safe ----------
if (want("fight")) {
  await toSandbox();
  const made = await f.ev(`(async () => {
    const scene = game.scenes.active;
    const tok = scene?.tokens.find((t) => !t.actor?.hasPlayerOwner) ?? scene?.tokens.contents[0];
    if (!tok) return { error: "no token on the active scene" };
    const c = await Combat.implementation.create({ scene: scene.id, active: true });
    await c.createEmbeddedDocuments("Combatant", [{ tokenId: tok.id, sceneId: scene.id, actorId: tok.actorId, hidden: true }]);
    await c.startCombat();
    return { id: c.id, token: tok.name, scene: scene.name, started: c.started };
  })()`, 30000).catch((e) => ({ error: String(e?.message ?? e) }));
  if (made.error || !made.started) fail("3. a test combat started on the sandbox scene", made);
  else {
    info(`3. test combat ${made.id} on "${made.scene}" with ${made.token} (hidden)`);
    let rs = null;
    for (let i = 0; i < 20; i++) { await sleep(2000); rs = await refreshStatus(); if (rs.fight) break; }
    check(rs.table?.combat_known, "3. the table's window reports fights (it runs the pushed watch.js; else press F5 in the Gamemaster window)", rs.table);
    check(rs.fight && rs.blocks.includes("a fight is on"), "3. the bridge sees the fight and holds refreshes", { fight: rs.fight, blocks: rs.blocks });
    const t = Date.now() / 1000;
    const lastBefore = rs.last?.t ?? 0;
    const asked = await post("/refresh", { mode: MODE });
    check(asked.ok, "3. POST /refresh is taken", asked);
    let started = false;
    for (let i = 0; i < 30; i++) {
      await sleep(2000);
      rs = await refreshStatus();
      if (["handover", "startup"].includes(rs.turn_kind) || (rs.last?.t ?? 0) > lastBefore) { started = true; break; }
    }
    check(!started, "3. nothing happens for a minute while the fight is on", rs.turn_kind ?? rs.last);
    const gone = await f.ev(`(async () => { const c = game.combats.get(${JSON.stringify(made.id)}); if (c) await c.delete(); return !game.combats.get(${JSON.stringify(made.id)}); })()`, 20000)
      .catch((e) => String(e?.message ?? e));
    check(gone === true, "3. the test combat was deleted", gone);
    const rec = await nextRefresh(t);
    check(rec?.ok === true && rec.reason === "asked", "3. once the fight is over, the asked refresh goes through", rec);
  }
}

// ---------- 4. a failed handover is harmless ----------
if (want("fail")) {
  await toSandbox();
  const aside = fs.existsSync(NOTE) && fs.statSync(NOTE).isFile()
    ? path.join(PANEL, "logs", `handover-tutorial-pctest-${new Date().toISOString().replace(/[:.]/g, "-")}.md`) : null;
  if (fs.existsSync(NOTE) && !aside) { fail("4. the note path is free for the switch (a folder is already there)", NOTE); }
  else {
    if (aside) fs.renameSync(NOTE, aside);
    fs.mkdirSync(NOTE);
    info(`4. the switch is on: an empty folder at ${NOTE}${aside ? `; the note waits in ${aside}` : ""}`);
    try {
      const before = await state();
      const failsBefore = (await refreshStatus()).failures;
      const t = Date.now() / 1000;
      const asked = await post("/refresh", { mode: MODE });
      check(asked.ok, "4. POST /refresh is taken", asked);
      const rec = await nextRefresh(t);
      check(rec && rec.ok === false && rec.failed, "4. the handover is refused (no note could be written)", rec);
      const after = await state();
      const rs = await refreshStatus();
      check(after.session === before.session, "4. the conversation is untouched (same session)", { before: before.session, after: after.session });
      check(rs.failures === failsBefore + 1, `4. the failure is counted (${rs.failures} in a row now; two stop refreshes for the night)`);
      const added = after.history.slice(before.count).filter((e) => !(e.role === "note" && e.secret));
      check(!added.length, "4. nothing a player could see was added", added);
      const r = await play("[Build test, from Claude's PC step: one short beat, in the scene.] " + `${A.pc} finishes his stew and listens to the rain.`,
        { who: A.pc, user: A.user });
      check(r.ok && r.text && !/refresh|handover/i.test(r.text), "4. the next message is answered as before, with no word of the refresh", r.ok ? r.text.slice(0, 200) : r.why);
      check((await state()).session === before.session, "4. it is still the same conversation");
    } finally {
      try { fs.rmdirSync(NOTE); } catch (e) { fail(`4. the switch's folder was removed (it is not empty: look inside ${NOTE}, then remove it by hand)`, String(e?.message ?? e)); }
      if (aside && !fs.existsSync(NOTE)) { fs.renameSync(aside, NOTE); info("4. the note is back in sandbox\\handover.md"); }
    }
  }
}

// ---------- 5. the nudge fix ----------
let held = null;                                     // each digest's event count before check 5 (cleared after if 0)
if (want("nudge")) {
  const cam = await state("campaign");
  const camLive = !!cam.session && cam.history.some((e) => e.role === "dm")
    && Date.now() / 1000 - Math.max(0, ...cam.history.map((e) => e.t ?? 0)) < 2 * 3600 - 15 * 60;
  if (!st0.alerts_on) info("5. alerts and nudges are switched off in the panel: no nudge could fire either way");
  let quietMode, tableMode, scene = null;
  if (camLive) { quietMode = "campaign"; tableMode = MODE; }
  else {
    // The mirror case needs the table on a campaign scene: the one it started on, else the players' side of the
    // GM screen (no tokens, shown at breaks), else any other campaign scene but the rules side of the GM screen.
    scene = start && !start.sandbox ? start.id : await f.ev(`(() => {
      const c = game.scenes.filter((s) => !s.getFlag("world", "tutorial") && s.name !== "GM Screen");
      return (c.find((s) => s.name === "GM Screen (player side)") ?? c[0])?.id ?? null; })()`);
    const live = (await state()).history.some((e) => e.role === "dm");
    if (!scene || !live) info(`5. skipped: ${!scene ? "the world has no campaign scene to put the table on" : "the sandbox conversation has no DM reply yet"}`);
    else { quietMode = MODE; tableMode = "campaign"; }
  }
  if (quietMode) {
    held = { campaign: (await post("/digest", { mode: "campaign" })).events, [MODE]: (await post("/digest", { mode: MODE })).events };
    // Arm the quiet conversation's nudge timer (it may have been spent since its last real turn): one stand-in
    // player event, which counts as table activity and gives no DM turn. Only into an empty digest, so it is
    // cleared afterwards and never reaches the DM.
    if (held[quietMode] === 0) {
      await post("/observe", { events: [{ kind: "presence", t: Date.now() / 1000, by: "Build test", gm: false, mode: quietMode,
        who: "Build test (starts the quiet timer)", on: true }] });
      info(`5. the ${quietMode === MODE ? "sandbox" : "campaign"} conversation's quiet timer starts now (one stand-in table event, no DM turn)`);
    } else info(`5. the ${quietMode === MODE ? "sandbox" : "campaign"} digest holds ${held[quietMode]} event(s), so its quiet timer is left as it is (the check may prove less)`);
    if (camLive) await toSandbox();
    else {
      const name = await activate(f, scene); await sleep(20000);
      info(`5. the campaign has not been played in the last two hours: checking the mirror case (table on the campaign scene "${name}", sandbox live)`);
    }
    const rs = await refreshStatus(quietMode);
    check(rs.table?.mode === tableMode, `5. the bridge sees the table on the ${tableMode === MODE ? "sandbox" : "campaign"}`, rs.table);
    const t = Date.now() / 1000;
    info(`5. ten quiet minutes (nobody types; the ${tableMode === MODE ? "sandbox" : "campaign"} conversation may get its own nudge)`);
    await sleep(10 * 60000);
    const turns = usageLines(t).filter((l) => l.mode === quietMode && l.kind !== "refresh");
    check(!turns.length, `5. the ${quietMode === MODE ? "sandbox" : "campaign"} conversation got no turn in ten quiet minutes`, turns.map((l) => `${l.kind} at ${l.at}`));
    const own = usageLines(t).filter((l) => l.mode === tableMode);
    info(`5. the table's own conversation had ${own.length} turn(s) meanwhile${own.length ? ` (${own.map((l) => l.kind).join(", ")})` : ""}`);
  }
}

await restore();
if (held) {
  // check 5's stand-in event and scene switches made digest lines; drop them where the digest held nothing before
  await sleep(5000);
  for (const [mode, n] of Object.entries(held)) {
    const which = mode === MODE ? "sandbox" : "campaign";
    if (n === 0) { await post("/digest", { mode, clear: true }); info(`5. the ${which} digest is cleared of the test's own lines`); }
    else info(`5. the ${which} digest held ${n} event(s) before the check, so the test's scene switches stay in it`);
  }
}
done();
