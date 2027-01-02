// Fights by code (fight.js), a part: The PC step's test channel (dm-kit/build-test/fight-engine): what a test may ask the engine's window.
// fight.js holds the map of the parts and passes on what other files import.
import { clearTimeout, setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { npcAttack } from "./fight-attack.js";
import { misfireHolds } from "./fight-blast.js";
import { putCrit, namedDamage } from "./fight-harm.js";
import { parseAttackLine, parseDamageLine, tokenNamed } from "./fight-lines.js";
import { luckPass } from "./fight-luck.js";
import { meleeOthers } from "./fight-odds.js";
import { dropBlow } from "./fight-settle.js";
import { callOffs, noteTestLine, playOrders } from "./fight-run.js";
import { G, engineOn, ownsCard, wounds, advOf, playersScene, FORCED_MS, RUN, recs, isDown, F, isTableGM, CHANNEL, drawnLate, actedOver, playedUpTo } from "./fight-table.js";

// ---------------------------------------------------------------- the PC step's test (dm-kit/build-test/fight-engine)
// It runs in the hidden Claude login and asks the engine, wherever that runs (the table GM's window, or the hidden
// login itself when it is the only GM in), over the socket. Only a GM login's asking is answered.
export const TEST_RUNS = {
  quiet: (on) => { F.quiet = !!on; return F.quiet; },
  force: (list) => { F.forced = Array.isArray(list) ? [...list] : []; F.forcedUntil = Date.now() + FORCED_MS; return F.forced.length; },
  state: () => ({ build: F.build, quiet: !!F.quiet, user: G().user.name, acted: actedOver(), lines: F.lines, recs: [...recs.values()].map(({ timer, ...x }) => x) }),
  attack: async ({ line, mode }) => { const t = await npcAttack(parseAttackLine(line), mode); return { ok: !!t?.result, messageId: t?.context?.messageId ?? t?.message?.id ?? null, reload: t?.reload ?? null }; },
  damage: async ({ line, mode, began = null }) => { await namedDamage(parseDamageLine(line), mode, { began, line }); return true; },
  note: ({ line }) => noteTestLine(line),
  // a run as a DM reply would bring it (#88): orders [{k, line}], played after any run still going. It answers at
  // once (a run can take minutes); runState says how it stands: {on, done (runs ended since the window loaded), ...}
  // t: the time of the reply that brings it, for the played mark (#234)
  run: ({ orders, mode = "tutorial", beat, wait, t = null }) => {
    RUN.playing = RUN.playing.then(() => playOrders({ orders, text: "", doSeq: null, began: null, t }, mode, engineOn(), { ...(beat != null ? { beat } : {}), ...(wait != null ? { wait } : {}) }))
      .catch((e) => console.error("Malus fight | run", e)).then(() => { F.runsDone = (F.runsDone ?? 0) + 1; F.lastRun = { n: RUN.n, told: RUN.told, stopped: RUN.stopped, i: RUN.i }; });
    return { started: true, done: F.runsDone ?? 0 };
  },
  // the "called off" lines of a DM reply (#209), before anything else of it
  off: async ({ line, mode = "tutorial" }) => { await callOffs({ text: line, orders: [] }, mode, engineOn()); return true; },
  runState: () => ({ on: RUN.on, done: F.runsDone ?? 0, last: F.lastRun ?? null, n: RUN.n, told: RUN.told, stopped: RUN.stopped, i: RUN.i, played: { ...playedUpTo } }),
  engaged: () => globalThis.MalusNPC?.engagedState?.() ?? null,   // the Engaged pass in this window (#85): its passes, last pass and log
  owns: ({ id }) => ownsCard(G().messages.get(id)),   // would the forwarder keep this card out of the digest? (#103)
  // a PC's misfire waiting on their Fortune (#119): the attack message ids, and one landed now (the test's stand-in for the wait)
  misfires: () => [...misfireHolds.keys()],
  landMisfire: ({ id }) => { const end = misfireHolds.get(id); end?.("landed"); return !!end; },
  // a test ends the hits still held before it deletes tokens (#103 A5): each is dropped, applied nowhere, told nothing
  dropHolds: () => {
    let n = 0;
    for (const r of recs.values()) {
      const luck = !!r.luck && !r.luck.done;      // a hit waiting for a nemesis's Fortune (#98 Build 2) is dropped the same way
      if ((!r.held && !luck) || r.endedAt || r.applied || r.settling) { if (luck) r.luck.done = true; continue; }
      dropBlow(r);
      n++;
    }
    for (const end of [...misfireHolds.values()]) { end("dropped"); n++; }   // a PC's misfire waiting (#119)
    return n;
  },
  luckPass: ({ mode = null } = {}) => { luckPass(null, mode); return true; },   // as the bridge's chore does when a reply ended
  // what this window sees for a shot, read only (test-table-rules.mjs, 2026-11-28): the shooter as the system's weapon
  // dialog finds it (its token on the canvas, an attack it is defending against), and whom the engine counts as Engaged
  // with the target, with each token near it and why it is in or out; an NPC target's turn sheet as this window makes it (#133)
  look: ({ shooter, target }) => {
    const scene = playersScene(), toks = scene ? (scene.tokens.contents ?? [...scene.tokens]) : [], N = globalThis.MalusNPC;
    const sh = shooter ? tokenNamed(toks, shooter) : null, tt = target ? tokenNamed(toks, target) : null;
    const out = { scene: scene?.name ?? null, canvas: G().canvas?.scene?.id === scene?.id, unseen: !!globalThis.document?.hidden,
      late: drawnLate(scene).map((t) => ({ name: t.name, drawn: [t.x, t.y], stands: [t._source.x, t._source.y] })) };   // a covered window's tokens (#131)
    if (sh?.actor) {
      const a = sh.actor, act = a.getActiveTokens?.() ?? [];
      out.shooter = { name: sh.name, active: act.length, oppose: a.flags?.oppose ?? null, attacked: !!a.attacker, statuses: [...(a.statuses ?? [])], adv: advOf(a) };
      try { if (act[0] && tt?.object) out.shooter.yards = G().canvas.grid.measurePath([act[0].center, tt.object.center]).distance; } catch {}
    }
    if (tt && N) {
      const c = N.fightOn?.(scene);
      out.round = c?.round ?? null;
      out.record = c?.getFlag?.("world", "malusEngaged") ?? null;
      out.engaged = N.engagedWith(tt).map((o) => o.name);
      out.sheet = tt.actor && !N.isPCToken(tt) ? N.turnSheet(tt) : null;
      out.others = meleeOthers(tt, sh?.id ?? null).map((o) => o.name);
      out.near = toks.filter((o) => o.id !== tt.id && N.gap(tt, o) <= 4).map((o) => ({ name: o.name, gap: Math.round(N.gap(tt, o) * 100) / 100,
        reach: N.inReach(tt, o), gone: N.isGone(o), down: isDown(o), wounds: wounds(o.actor), x: o.x, y: o.y }));
    }
    return out;
  },
  // a Critical Wound put on as the engine puts one on (its own test routed or rolled), and the test dialogs it left
  crit: async ({ actorUuid, itemUuid }) => {
    const a = globalThis.fromUuidSync?.(actorUuid), item = await globalThis.fromUuid(itemUuid);
    if (!a || item?.documentName !== "Item") throw new Error("no such actor or item");
    const data = item.toObject();
    delete data._id;
    return putCrit(a, data);
  },
  closeTests: async ({ actorUuid }) => {
    let n = 0;
    for (const app of globalThis.foundry?.applications?.instances?.values?.() ?? []) {
      if (typeof app?.bypass === "function" && app.actor?.uuid === actorUuid) { try { await app.close(); n++; } catch {} }
    }
    return n;
  },
};
export const asked = new Map();
export async function ask(run, args) {
  if (isTableGM()) return TEST_RUNS[run](args);
  const id = Math.random().toString(36).slice(2);
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => { asked.delete(id); reject(new Error("the engine's window did not answer (is it reloaded since the push?)")); }, 15000);
    asked.set(id, (r) => { clearTimeout(t); asked.delete(id); r.error ? reject(Object.assign(new Error(r.error), r.stack ? { stack: `Error: ${r.error}\n(in the engine's window)\n${r.stack}` } : {})) : resolve(r.value); });
    G().socket.emit(CHANNEL, { fightTest: { id, run, args, from: G().user.id } });
  });
}
export async function onTestAsk(q) {
  if (!isTableGM() || !G().users.get(q?.from)?.isGM || !TEST_RUNS[q.run]) return;
  let reply;
  try { reply = { value: await TEST_RUNS[q.run](q.args) }; }
  catch (e) {   // the stack too, so a test sees where it threw in this window (#50: a pistol's "reading 'corruption'")
    console.error("Malus fight | test", q.run, e);
    reply = { error: String(e?.message ?? e), stack: String(e?.stack ?? "").split("\n").slice(1, 13).join("\n") };
  }
  G().socket.emit(CHANNEL, { fightTestReply: { id: q.id, to: q.from, ...reply } });
}
