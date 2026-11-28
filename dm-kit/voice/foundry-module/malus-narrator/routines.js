// Malus routines (2026-11-27, issue #24 Build 2, brief project-files/briefs/npc-state-movement.md "Build 2").
// An NPC's routine is on its state (flags.world.malusState.routine), set only by the DM's "> NPC:" line (npc-rules.js
// parseRoutine, npc.js setState). This file walks them, on the table GM's window only (the active GM login that isn't
// "Claude", else the Claude login), through the Scene Maker's move with by: "routine" (watch.js and the bridge keep
// those walks out of the DM's digest; the roster does not count them as news):
//   - follow: once the followed token has stood still for a second, walk to beside it by the route (the Scene Maker's
//     {near}); never onto another map. A walk that failed is tried again RETRY_MS later, or as soon as the target stands
//     still somewhere new. A hireling with no routine of its own follows its employer (npc.js routineOf).
//   - beat: spot to spot, a pause at each, only while players are on that map and the game is not paused. A spot it
//     cannot reach is tried again RETRY_MS later; after TRIES failures running the beat stops and the DM hears it once.
//   - a timed step ("at 23:00 to the cellar[, then sleeping]"): when the world time passes the hour (a pass, or the
//     calendar moved by hand), a walk there when players are on the map and no fight is, else put there; once, and the
//     DM's digest gets one line. A step that fails is tried again RETRY_MS later and spent after TRIES failures.
//     Only on maps of the space whose date is up (space.js), never mid-swap.
//   - a fight on a map stops every routine there: the routine is taken off and the roster says "Routine stopped by the
//     fight (was: ...)" until the DM sets something. A hireling's own following only waits out the fight.
// Follow and beat walk on the players' map only: a map nobody is looking at has nobody to follow (Build 2 choice).
// Campaign-neutral: no campaign, map, PC or player name in this file. Tests: tools/test/routines.test.mjs.
import { setInterval, setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import * as R from "./npc-rules.js";
import { isFight } from "./rounds-engine.js";
import { sceneSpace, activeSpace } from "./space.js";
import { stateOf, writeState, npcTokens, pcTokens, gap, routineOf, fightOn, noteBy, rosterSoon, playersSceneNow } from "./npc.js";

export const BUILD = "routines 2026-11-28 b2.2";   // the health report carries it: a PC test can tell which file a window runs
export const TICK_MS = 500;          // how often the routines look
export const STILL_MS = 1000;        // a followed token stood still this long: the follower walks (the brief: a second)
export const FOLLOW_YARDS = 2;       // within two yards of it (edge to edge) is beside it
export const PAUSE_MS = 20000;       // a beat's pause at each spot
export const RETRY_MS = 15000;       // a walk that failed is tried again this long after (a door shut, a token in the way)
export const TRIES = 3;              // a beat's spot or a timed step that fails this many times running is given up
export const WALK_MS = 60000;        // a walk of ours that has not answered in this long is given up (its token freed)
const G = () => globalThis.game;
const lc = (s) => String(s ?? "").trim().toLowerCase();
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const tableGM = () => (G()?.users?.find?.((u) => u.active && u.isGM && u.name !== "Claude") ?? G()?.users?.activeGM)?.isSelf;
const sceneMode = (scene) => (scene?.getFlag?.("world", "tutorial") ? "tutorial" : "campaign");
const jumping = () => !!globalThis.MalusSpace?.jumping;
const hhmm = (r) => `${String(num(r.hour)).padStart(2, "0")}:${String(num(r.minute)).padStart(2, "0")}`;

// ---------------------------------------------------------------- memory (this window only; rebuilt from the flags)
const seen = new Map();       // a followed token's id -> {at: "x,y", since}: where it stands and since when
const followed = new Map();   // a follower's id -> "x,y" of its target when it last walked to it (no second walk until it moves)
const beats = new Map();      // a beat walker's id -> {key, i, nextAt, fails}
const retry = new Map();      // a follower or a timed step's token id -> {at: not before this, n: failures running, here?}
const busy = new Map();       // token ids with a walk of ours under way -> {since, name}
const answers = [];           // the last walks of ours and what the Scene Maker answered (the health report, a PC test)
let ticking = false;

// The DM changed these tokens' state (npc.js setState): their beat and follow start afresh
export function changed(tds = []) {
  for (const t of tds) { if (!t?.id) continue; beats.delete(t.id); followed.delete(t.id); retry.delete(t.id); }
}
export function reset() { seen.clear(); followed.clear(); beats.clear(); retry.clear(); busy.clear(); answers.length = 0; ticking = false; }
// a follower waits out its retry only while its target still stands where the failed walk was going (`here`); a timed
// step has no `here`
const waitingRetry = (id, now, here) => { const r = retry.get(id); return !!r && num(r.at) > now && (here === undefined || r.here === here); };
function failed(id, now, here) { const n = num(retry.get(id)?.n) + 1; retry.set(id, { at: now + RETRY_MS, n, ...(here === undefined ? {} : { here }) }); return n; }

// ---------------------------------------------------------------- the Scene Maker's move, as a routine
async function sceneMaker(args) {
  const m = G()?.macros?.getName?.("Scene Maker");
  if (!m) return "no Scene Maker macro";
  try { return String((await m.execute({ args, ...args })) ?? ""); } catch (e) { return `the Scene Maker failed: ${e.message}`; }
}
const moveArgs = (scene, who, to, more = {}) => ({ action: "move", space: sceneSpace(scene), place: scene.id, who: [].concat(who),
  to, open: true, by: "routine", line: true, quiet: true, ...more });
const okSaid = (s) => /^ok\b/i.test(String(s ?? ""));
// A walk of ours: its tokens are busy until the Scene Maker answers, or WALK_MS at most (a walk that never answers
// would hold its token for good: the PC step, 2026-11-28, saw a follower that never walked again)
async function walking(ids, job, kind = "walk", names = []) {
  const t0 = Date.now();
  ids.forEach((id, i) => busy.set(id, { since: t0, name: names[i] ?? null }));
  let timer = null;
  try {
    const out = await Promise.race([job(), new Promise((r) => { timer = setTimeout(() => r(`no answer from the Scene Maker in ${WALK_MS / 1000} s`), WALK_MS); })]);
    note(kind, names, out, t0);
    return out;
  } catch (e) { note(kind, names, `failed: ${e.message}`, t0); return `failed: ${e.message}`; }
  finally { if (timer) clearTimeout(timer); ids.forEach((id) => busy.delete(id)); }
}
function note(kind, names, answer, t0) {
  answers.push({ at: Date.now(), kind, who: names.join(", "), said: String(answer ?? "").slice(0, 200), ms: Date.now() - t0 });
  if (answers.length > 8) answers.shift();
}
export const walks = () => answers.slice();
// the walks of ours under way now, and for how long (the health report: a walk that never answers holds its token)
export const busyNow = (now = Date.now()) => [...busy].map(([id, b]) => ({ id, who: b?.name ?? null, ms: now - num(b?.since, now) }));

// ---------------------------------------------------------------- a fight stops every routine on its map
export async function stopForFights() {
  let n = 0;
  for (const c of G()?.combats ?? []) {
    if (!isFight(c)) continue;
    const scene = c.scene ?? G()?.scenes?.get?.(c.sceneId);
    if (!scene) continue;
    for (const td of npcTokens(scene)) {
      const st = stateOf(td);
      if (!st?.routine) continue;
      const { routine, ...rest } = st;
      await writeState(td, { ...rest, stopped: R.routineWords(routine) });
      noteBy(td.id, "fight");
      beats.delete(td.id); followed.delete(td.id);
      n++;
    }
  }
  if (n) rosterSoon();
  return n;
}

// ---------------------------------------------------------------- follow
// -> [{target, followers: [td]}]: who walks now. A target stood still STILL_MS; a follower more than FOLLOW_YARDS from
// it and not already sent to where it stands.
export function followJobs(scene, now = Date.now()) {
  const out = new Map();
  for (const td of npcTokens(scene)) {
    if (busy.has(td.id)) continue;
    const r = routineOf(td);
    if (r?.kind !== "follow") continue;
    const target = scene.tokens?.get?.(r.who) ?? [...(scene.tokens ?? [])].find((t) => t.id === r.who);
    if (!target || stateOf(target)?.gone || busy.has(target.id)) continue;
    const s = seen.get(target.id), here = `${num(target.x)},${num(target.y)}`;
    if (!s || s.at !== here) { seen.set(target.id, { at: here, since: now }); continue; }
    if (now - s.since < STILL_MS) continue;
    if (followed.get(td.id) === here || waitingRetry(td.id, now, here)) continue;
    if (gap(td, target) <= FOLLOW_YARDS) { followed.set(td.id, here); continue; }
    const job = out.get(target.id) ?? { target, followers: [], now };
    job.followers.push(td);
    out.set(target.id, job);
  }
  return [...out.values()];
}
async function follow(scene, job) {
  const here = `${num(job.target.x)},${num(job.target.y)}`, ids = job.followers.map((t) => t.id);
  const ans = await walking(ids, () => sceneMaker(moveArgs(scene, ids, { near: job.target.id })), "follow", job.followers.map((t) => t.name));
  // walked: again only once the target moves; not: again RETRY_MS later, or as soon as the target stands somewhere
  // new (no old "walked to here" is kept: it could be where the target is going back to)
  if (okSaid(ans)) for (const id of ids) { followed.set(id, here); retry.delete(id); }
  else {
    for (const id of ids) { followed.delete(id); failed(id, num(job.now, Date.now()), here); }
    console.warn(`Malus routines | follow ${job.followers.map((t) => t.name).join(", ")}: ${ans}`);
  }
  return ans;
}

// ---------------------------------------------------------------- beat
export function beatJobs(scene, now = Date.now()) {
  const out = [];
  for (const td of npcTokens(scene)) {
    if (busy.has(td.id)) continue;
    const r = stateOf(td)?.routine;
    if (r?.kind !== "beat" || !(r.spots?.length >= 2)) continue;
    const key = r.spots.map(lc).join("|");
    let b = beats.get(td.id);
    if (!b || b.key !== key) { b = { key, i: 0, nextAt: 0, fails: 0 }; beats.set(td.id, b); }
    if (now < b.nextAt) continue;
    out.push({ td, spot: r.spots[b.i % r.spots.length], beat: b, now });
  }
  return out;
}
async function beat(scene, job) {
  const { td, spot, beat: b } = job;
  const said = await walking([td.id], () => sceneMaker(moveArgs(scene, td.id, spot)), "beat", [td.name]);
  // the pause counts from its arrival
  if (okSaid(said)) { b.i = (b.i + 1) % Math.max(1, num(stateOf(td)?.routine?.spots?.length, 1)); b.fails = 0; b.nextAt = Math.max(Date.now(), num(job.now)) + PAUSE_MS; return said; }
  // a spot it cannot reach now (a door shut, a token in the way): again a little later
  b.fails = num(b.fails) + 1;
  if (b.fails < TRIES) { b.nextAt = num(job.now, Date.now()) + RETRY_MS; return said; }
  // TRIES times running: the beat stops, and the DM hears it once
  const st = stateOf(td) ?? {};
  if (st.routine?.kind === "beat") {
    const { routine, ...rest } = st;
    await writeState(td, rest);
    beats.delete(td.id);
    say(scene, `${td.name}'s beat stopped: it could not walk to ${spot} (${String(said).replace(/^\s*\[?move\]?\s*/i, "").replace(/\.$/, "")}). It stands where it is.`);
    rosterSoon();
  }
  return said;
}

// ---------------------------------------------------------------- the timed step
// now: the world time; ms: this window's clock (a step that failed waits RETRY_MS of it)
export function timedJobs(now = num(G()?.time?.worldTime), ms = Date.now()) {
  if (jumping()) return [];
  const space = activeSpace(), out = [];
  for (const scene of G()?.scenes ?? []) {
    if (sceneSpace(scene) !== space) continue;
    for (const td of npcTokens(scene)) {
      const r = stateOf(td)?.routine;
      if (r?.kind === "at" && Number.isFinite(Number(r.due)) && num(r.due) <= now && !busy.has(td.id) && !waitingRetry(td.id, ms)) out.push({ scene, td, r, ms });
    }
  }
  return out;
}
async function timed(job, players) {
  const { td } = job;
  busy.set(td.id, { since: Date.now(), name: td.name });   // at once: no later look runs the step while it walks
  try { return await timedStep(job, players); } finally { busy.delete(td.id); }
}
// The step is spent (taken off the state) once it went, or after TRIES failures running; the routine it had, unless
// the DM set another meanwhile
async function spend(td, r) {
  const st = stateOf(td) ?? {};
  if (st.routine?.kind !== "at" || num(st.routine.due) !== num(r.due)) return;
  const { routine, ...rest } = st;
  await writeState(td, rest);
}
async function timedStep(job, players) {
  const { scene, td, r } = job;
  const walk = !!players && players.id === scene.id && !fightOn(scene) && !G()?.paused;
  const out = r.to === "out";
  const args = moveArgs(scene, td.id, out ? "out" : r.to, { ...(out && r.by ? { way: r.by } : {}), ...(r.then && !out ? { doing: r.then } : {}),
    ...(walk ? {} : { force: true }) });
  const t0 = Date.now();
  let said = await sceneMaker(args), how = "";
  if (walk && !okSaid(said)) {
    const again = await sceneMaker({ ...args, force: true });
    if (okSaid(again)) { how = ` (it could not walk there: ${clip(said)}; put there)`; said = again; }
  }
  note("timed", [td.name], said, t0);
  const where = out ? `went out${r.by ? ` by ${r.by}` : ""}` : `went to ${r.to}`;
  if (okSaid(said)) {
    retry.delete(td.id);
    await spend(td, r);
    say(scene, `Timed step (${hhmm(r)}): ${td.name} ${where}${walk ? "" : ", put there with nobody watching"}${how}${r.then && !out ? `; doing ${r.then}` : ""}.`);
  } else if (failed(td.id, num(job.ms, Date.now())) >= TRIES) {
    retry.delete(td.id);
    await spend(td, r);
    say(scene, `Timed step (${hhmm(r)}): ${td.name} could not go (${clip(said)}). It stays where it was; the step is spent.`);
  } else console.warn(`Malus routines | timed step ${td.name}: ${said} (again in ${RETRY_MS / 1000} s)`);
  rosterSoon();
  return said;
}
const clip = (s) => { const t = String(s ?? "").replace(/^\s*\[?move\]?\s*/i, "").trim().replace(/\.$/, ""); return t.length > 140 ? `${t.slice(0, 139)}…` : t; };
function say(scene, line) {
  try { globalThis.DMHelperWatch?.say?.(line, sceneMode(scene)); } catch (e) { console.warn("Malus routines | digest", e); }
}

// ---------------------------------------------------------------- the tick
// One look: fights stop routines, timed steps fall due, and on the players' map (no fight there) follows and beats walk.
// Each walk runs on its own; a token already walking for us is left alone until it is done. -> the walks started
export async function tick(now = Date.now()) {
  if (ticking) return [];
  ticking = true;
  const started = [];
  try {
    await stopForFights();
    const players = playersSceneNow();
    for (const j of timedJobs(num(G()?.time?.worldTime), now)) started.push(timed(j, players));
    if (players && !fightOn(players) && !G()?.paused) {
      for (const j of followJobs(players, now)) started.push(follow(players, j));
      for (const j of beatJobs(players, now)) started.push(beat(players, j));
    }
  } catch (e) { console.warn("Malus routines | tick", e); }
  finally { ticking = false; }
  return started;
}

export function initRoutines() {
  globalThis.MalusRoutines = { BUILD, changed, tick, followJobs, beatJobs, timedJobs, stopForFights, reset, walks, busyNow, TICK_MS, STILL_MS, PAUSE_MS,
    RETRY_MS, TRIES, WALK_MS };
  if (!G()?.user?.isGM) return;
  setInterval(() => { if (tableGM()) tick().catch((e) => console.warn("Malus routines | tick", e)); }, TICK_MS);
  // the calendar moved (a pass, or by hand): the timed steps at once rather than on the next look
  globalThis.Hooks?.on?.("updateWorldTime", () => { if (tableGM()) tick().catch((e) => console.warn("Malus routines | tick", e)); });
  console.log("Malus routines | ready");
}
