// Malus Narrator: Corruption, the Foundry half (issue #92, brief project-files/briefs/corruption.md). The DM stops doing
// sums and stops setting numbers on sheets:
//   - "> Do: corruption minor, endurance, everyone, the warpstone shard" (do.js): each PC named (everyone: each PC's
//     token on the players' map) gets the system's own Corruption test through the test engine (tests.js, #90): owed in
//     the window that plays them, at Challenging, the source on the test. The system works out the points and writes
//     them (Core p. 182). A PC whose player is away is not tested and is named; an NPC or hireling is refused (NPC
//     Corruption is not tracked). When the last of them has rolled the DM gets ONE line for all of them (the engine's
//     own lines are held back); one still owed after a minute is named in a "so far" line, and the whole line comes
//     again when it lands;
//   - after any change of a PC's count (their test, a Dark Deal, the DM's sheet line) code whispers that player how
//     many more they can take before the test for mutation (the DM no longer whispers it);
//   - the limit (Core p. 183): whenever a PC's count stands over it and no test for mutation was rolled since it went
//     over, that test is owed: code opens it through the engine in the player's window (so a closed window leaves it
//     owed, with its gold button), never the system in whatever window changed the number (its checkCorruption is
//     guarded for a player's character while a table window is in). A failed one: the system takes Willpower Bonus
//     points off and fallen.js (#82) gives the player the mutation card; a passed one leaves the count over the limit
//     until it rises again. The DM gets the result in one line. A player who is away gets it when they are back;
//   - a fight's end: the system's "End Combat - Corruption" whisper is dropped before it is made; when a creature with
//     the Corruption trait fought, the DM is told who had real contact with it (melee blows, wounded in melee) and who
//     did not (Enemy in Shadows, "How Much Corruption?"). Nothing is started by code (the DM decides).
//   - what a PC's last points came from (a test's source) is kept on the PC, for what may whisper to them (dark-voice.js, #187).
// What runs where: the line, the results, the whispers and the fight's end run in the table GM's window (the Gamemaster
// login, else the hidden Claude login); the guard on the system's own test is in every window.
// Rule Zero: code never rolls or fails a PC's test and never chooses a Dark Deal or Dark Whispers: those are the
// player's. Campaign-neutral: nothing here knows a campaign, a creature or a PC.
// Pure parts: corruption-engine.js (tools/test/corruption-engine.test.mjs); this file on a mock:
// tools/test/corruption-foundry.test.mjs. PC step: dm-kit/build-test/corruption/.
import * as E from "./corruption-engine.js";
import { isPC } from "./party.js";
import { isSandboxActor, sceneSpace, modeOfSpace } from "./space.js";
import { isFight } from "./rounds-engine.js";
import { whisperPlayers } from "./fallen.js";
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM, tableDue } from "./table.js";   // which window acts as the table (#135)

export const BUILD = "corruption 2027-01-01";
const MOD = "malus-narrator";
const KEY = "corruptionGroups";      // world setting: the groups of tests the DM's lines gave, the last few
const KEEP = 12;
const BRIDGE = "http://127.0.0.1:30777";
const MARK = "corruptionTested";     // a PC's world flag: the count after the last test for mutation was rolled
const DUE = "corruptionDue";         // a PC's world flag: over the limit while its player was away
const CAUSE = "corruptionCause";     // a PC's world flag: what its last points came from (dark-voice.js tells the DM, #187)
const CONTACT = "malusContact";      // a fight's world flag: the blows that touched a tainted token
export const ASKER = "corruption";
export const MUTATE = "corruption-mutate";
const SETTLE_MS = 4000;              // the system writes the points after the result is sent: this long to see them
const PARTIAL_MS = 60000;            // someone still owed this long after a line: the DM gets what is in so far
const G = () => globalThis.game;
const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rid = () => Math.random().toString(36).slice(2, 10);
const tests = () => globalThis.MalusTests ?? null;
// read and set by the PC step (globalThis.MalusCorruption): quiet keeps the DM's lines here; log says what code did
// partialMs, settleMs: the waits below (a test may shorten them)
const C = { build: BUILD, lines: [], quiet: false, log: [], whispers: [], partialMs: PARTIAL_MS, settleMs: SETTLE_MS, dropMs: 1500 };
const say = (what) => { C.log = [...C.log, { at: Date.now(), what }].slice(-80); };
export const isTable = tableGM;
const isPlayers = (actor) => !!actor && actor.type === "character" && !!isPC(actor);
const valueOf = (actor) => num(actor?.system?.status?.corruption?.value);
const maxOf = (actor) => num(actor?.system?.status?.corruption?.max);
const markOf = (actor) => { const m = actor?.getFlag?.("world", MARK) ?? actor?.flags?.world?.[MARK]; return m == null ? null : num(m); };
const spaceOf = (actor) => (isSandboxActor(actor) ? "sandbox" : "campaign");
const wpbOf = (actor) => num(actor?.system?.characteristics?.wp?.bonus);

// ---------------------------------------------------------------- the groups (a world setting)
export function registerCorruptionSettings() {
  G().settings.register(MOD, KEY, { name: "Corruption tests", scope: "world", config: false, type: Array, default: [] });
}
function groups() { try { return [...(G().settings.get(MOD, KEY) ?? [])]; } catch { return []; } }
async function saveGroups(next) { await G().settings.set(MOD, KEY, next.slice(-KEEP)); }
async function putGroup(g) { await saveGroups([...groups().filter((x) => x.id !== g.id), g]); }
// every read-change-write of the groups runs one at a time
let chain = Promise.resolve();
function serial(fn) { const run = chain.then(fn); chain = run.catch(() => {}); return run; }

// ---------------------------------------------------------------- telling the DM and the player
async function tell(text, space, now = true) {
  const mode = modeOfSpace(space);
  C.lines = [...C.lines, { at: Date.now(), mode, now: !!now, text }].slice(-30);
  if (C.quiet) return;
  try {
    await fetch(BRIDGE + "/round-end", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, mode, now: !!now }) });
  } catch (e) { console.warn("Malus corruption | couldn't reach the DM", e); }
}
// what the last points came from: a test's source, or nothing known (a Dark Deal, the DM's sheet line)
async function setCause(actor, text) {
  const was = actor?.getFlag?.("world", CAUSE) ?? null;
  if (!actor || was === (text || null)) return;
  if (text) await actor.setFlag("world", CAUSE, text); else await actor.unsetFlag("world", CAUSE);
}
async function whisper(actor, text) {
  C.whispers = [...C.whispers, { at: Date.now(), actorId: actor.id, text }].slice(-30);
  try { await whisperPlayers(actor, text, "Corruption"); } catch (e) { console.warn("Malus corruption | whisper", e); }
}

// ---------------------------------------------------------------- "> Do: corruption ..." (do.js, the table GM's window)
const tokensOf = (scene) => [...(scene?.tokens ?? [])];
function pcsIn(space) {
  return [...(G().actors ?? [])].filter((a) => isPlayers(a) && spaceOf(a) === space).map((a) => ({ id: a.id, name: a.name, actor: a }));
}
// a = {strength, skill, who: "everyone" | [names], source}; env = {scene, space?}
export async function line(a = {}, env = {}) {
  const r = E.readLine(a);
  if (r.error) return `failed: ${r.error}`;
  const T = tests();
  if (!T?.giveTest) return "failed: the test engine is not loaded in the table's window (press F5 there)";
  const scene = env.scene ?? null;
  const space = env.space ?? (scene ? sceneSpace(scene) : "campaign");
  let chosen, refused = [];
  if (r.who === "everyone") {
    if (!scene) return "failed: no map is up for the players: name who is exposed";
    const seen = new Map();
    // a hidden token is not in the scene for the players: everyone means those who are there
    for (const t of tokensOf(scene)) if (!t.hidden && isPlayers(t.actor) && !seen.has(t.actor.id)) seen.set(t.actor.id, { id: t.actor.id, name: t.actor.name, actor: t.actor });
    chosen = [...seen.values()];
    if (!chosen.length) return `failed: no player's character has a token on "${scene.name}": name who is exposed`;
  } else {
    const others = [...tokensOf(scene).filter((t) => t.actor && !isPlayers(t.actor)).map((t) => ({ id: t.id, name: t.name })),
      ...[...(G().actors ?? [])].filter((x) => !isPlayers(x) && spaceOf(x) === space).map((x) => ({ id: x.id, name: x.name }))];
    const w = E.pickWho(r.who, pcsIn(space), others);
    if (w.error) return `failed: ${w.error}`;
    chosen = w.pcs; refused = w.refused;
  }
  const g = { id: rid(), strength: r.strength, skill: r.skill, source: r.source, space, at: Date.now(), members: [] };
  for (const p of chosen) {
    const actor = p.actor ?? G().actors.get(p.id);
    const m = { actorId: actor.id, name: actor.name, before: valueOf(actor) };
    let res;
    try {
      res = await T.giveTest(actor, { skill: r.skill, difficulty: "challenging", why: E.whyText(r.strength, r.source), asker: ASKER,
        data: { group: g.id }, options: { corruption: r.strength } });
    } catch (e) { res = { state: "refused", why: String(e?.message ?? e).slice(0, 120) }; }
    if (res.state === "owed") g.members.push({ ...m, state: "owed", entryId: res.id });
    else if (res.state === "away") g.members.push({ ...m, state: "away" });
    else g.members.push({ ...m, state: "failed", why: res.why ?? `the engine answered ${res.state}` });
  }
  if (g.members.length) await serial(() => putGroup(g));
  say(`line ${g.id}: ${g.members.map((m) => `${m.name} ${m.state}`).join(", ") || "nobody"}${refused.length ? `; refused ${refused.join(", ")}` : ""}`);
  if (E.pending(g).length) armPartial(g.id);
  return E.doAnswer(g, refused);
}

// someone still owed a minute on: the DM gets what is in so far, once (only when someone has rolled)
const partials = new Map();
function armPartial(id) {
  clearTimeout(partials.get(id));
  partials.set(id, setTimeout(async () => {
    partials.delete(id);
    try {
      const g = await serial(async () => {
        const all = groups(), i = all.findIndex((x) => x.id === id), x = all[i];
        if (!x || x.partialSent || !E.pending(x).length || !x.members.some((m) => m.state === "rolled")) return null;
        all[i] = { ...x, partialSent: true };
        await saveGroups(all);
        return all[i];
      });
      if (g) await tell(E.groupLine(g), g.space, true);
    } catch (e) { console.warn("Malus corruption | so far", e); }
  }, C.partialMs));
}

// the system writes the points in the player's window after their result reached this one: wait to read them
async function settle(actor, want, ms = C.settleMs) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const a = G().actors.get(actor.id) ?? actor;
    if (valueOf(a) === want) return want;
    await sleep(200);
  }
  return valueOf(G().actors.get(actor.id) ?? actor);
}

// the engine's handler, by name: a PC's Corruption test was rolled (the table GM's window)
async function onRolled({ entry, actor, result }) {
  rolling.add(entry?.id); landing.add(actor?.id);
  try { return await landRolled({ entry, actor, result }); } finally { rolling.delete(entry?.id); landing.delete(actor?.id); }
}
async function landRolled({ entry, actor, result }) {
  const strength = entry?.test?.options?.corruption ?? E.STRENGTHS.find((s) => new RegExp(`\\(${s}\\)`, "i").test(entry?.why ?? "")) ?? "minor";
  const gain = E.pointsFor(strength, result);
  const mine = groups().filter((g) => g.members.some((m) => m.entryId === entry.id && m.state === "owed"));
  const before = mine[0]?.members.find((m) => m.entryId === entry.id)?.before ?? valueOf(actor);
  const now = gain ? await settle(actor, Math.max(0, before + gain)) : valueOf(G().actors.get(actor?.id) ?? actor);
  const max = maxOf(G().actors.get(actor?.id) ?? actor);
  if (gain) await setCause(G().actors.get(actor?.id) ?? actor, String(mine[0]?.source ?? "").slice(0, 120));
  say(`rolled ${actor?.name}: ${strength}, ${result.ok ? "passed" : "failed"} ${result.sl} SL, +${gain}, now ${now} of ${max}`);
  if (!mine.length) {           // its group is gone (a reload of an old world): the engine's own line carries it
    return gain ? `+${gain} Corruption by the system, now ${now} of ${max}; their player was told privately.` : "No Corruption.";
  }
  // two players' results can land together, each after its own wait: each lands on what is stored by then
  const out = await serial(async () => {
    const all = groups(), whole = [], sofar = [];
    let changed = false;
    for (let i = 0; i < all.length; i++) {
      const m = all[i].members.find((x) => x.entryId === entry.id && x.state === "owed");
      if (!m) continue;
      all[i] = E.landed(all[i], m.actorId, { result, gain, now, max }); changed = true;
      if (!E.pending(all[i]).length) whole.push(all[i]);
      // the minute passed with nobody rolled: this first result goes now, as the "so far" line
      else if (!all[i].partialSent && Date.now() - Number(all[i].at) >= C.partialMs) { all[i] = { ...all[i], partialSent: true }; sofar.push(all[i]); }
    }
    if (changed) await saveGroups(all);
    return { whole, sofar };
  });
  for (const g of out.whole) { clearTimeout(partials.get(g.id)); partials.delete(g.id); await tell(E.groupLine(g), g.space, true); }
  for (const g of out.sofar) await tell(E.groupLine(g), g.space, true);
  return { quiet: true };
}

// a member's owed test gone from the list without a roll (the DM's "> Do: owed drop", a reset): named as dropped, and
// the group's line goes when nobody else is owed. The engine takes an entry off the list just before its handler
// runs, so this looks a moment later and leaves alone the results landing here.
const rolling = new Set();           // entry ids whose result is landing here (onRolled)
const landing = new Set();           // and the PCs whose they are: a gain of theirs now is the test's
let dropTimer = null;
function onOwedChanged() {
  if (!isTable()) return;
  clearTimeout(dropTimer);
  dropTimer = setTimeout(() => { sweepDropped().catch((e) => console.warn("Malus corruption | a dropped test", e)); }, C.dropMs);
}
export async function sweepDropped() {
  const T = tests();
  if (!T?.owed) return [];
  const still = new Set(T.owed({ asker: ASKER }).map((e) => e.id));
  const done = await serial(async () => {
    const all = groups(), whole = [];
    let changed = false;
    for (let i = 0; i < all.length; i++) {
      const gone = all[i].members.filter((m) => m.state === "owed" && m.entryId && !still.has(m.entryId) && !rolling.has(m.entryId)).map((m) => m.entryId);
      if (!gone.length) continue;
      all[i] = E.dropped(all[i], gone); changed = true;
      if (!E.pending(all[i]).length && all[i].members.some((m) => m.state === "rolled")) whole.push(all[i]);
    }
    if (changed) await saveGroups(all);
    return whole;
  });
  for (const g of done) { clearTimeout(partials.get(g.id)); partials.delete(g.id); say(`group ${g.id}: a test dropped unrolled`); await tell(E.groupLine(g), g.space, true); }
  return done;
}

// ---------------------------------------------------------------- the limit (Core p. 183)
// Gives the test for mutation when it is owed and not already on the owed list. {state: none | owed | away | refused}
export async function checkLimit(actor) {
  const T = tests();
  const value = valueOf(actor), max = maxOf(actor), mark = markOf(actor);
  if (!isPlayers(actor) || !E.mutateOwed({ value, max, mark })) return { state: "none", value, max };
  if (T?.owed?.({ actor, asker: MUTATE })?.length) return { state: "owed", already: true, value, max };
  if (!T?.giveTest) return { state: "refused", why: "the test engine is not loaded", value, max };
  const res = await T.giveTest(actor, { skill: "Endurance", difficulty: "challenging", why: E.mutateWhy({ value, max }), asker: MUTATE,
    data: { value, max }, options: { mutate: true } });
  say(`limit ${actor.name} ${value} of ${max}: ${res.state}`);
  if (res.state === "away") { if (!actor.getFlag?.("world", DUE)) await actor.setFlag("world", DUE, true); }
  else if (actor.getFlag?.("world", DUE)) await actor.unsetFlag("world", DUE);
  return { ...res, value, max };
}
// the engine's handler: the test for mutation was rolled. A fail: the system takes Willpower Bonus off (fallen.js puts
// the card up in the player's window); either way the count after it is the mark, so only a new gain brings it again.
async function onMutateRolled({ actor, result }) {
  const a0 = G().actors.get(actor?.id) ?? actor;
  const wpb = wpbOf(a0), before = valueOf(a0);     // the system takes Willpower Bonus off after the result came here
  const value = result.ok ? valueOf(a0) : await settle(a0, Math.max(0, before - wpb));
  const a = G().actors.get(actor?.id) ?? a0, max = maxOf(a);
  if (value > max) await a.setFlag("world", MARK, value);
  else if (markOf(a) != null) await a.unsetFlag("world", MARK);
  cache.set(a.id, value);
  say(`mutate ${a.name}: ${result.ok ? "passed" : "failed"}, ${value} of ${max}`);
  return E.mutateText({ ok: result.ok, value, max, wpb });
}

// every change of a PC's count, in the table GM's window: the player's private line, the limit
const cache = new Map();             // actor id -> the count last seen here
async function onUpdateActor(actor, changes, options) {
  const raw = changes?.system?.status?.corruption?.value;
  if (raw === undefined) return;
  const v = num(raw), old = cache.get(actor.id);
  cache.set(actor.id, v);
  if (!isTable()) return;
  if (!isPlayers(actor) || options?.malusCorruption) return;      // the DM's sheet line: afterSheet answers it
  const max = maxOf(actor);
  if (v <= max) {                                                    // back at or under the limit: nothing is owed
    if (markOf(actor) != null) await actor.unsetFlag("world", MARK);
    if (actor.getFlag?.("world", DUE)) await actor.unsetFlag("world", DUE);
    const dropped = await tests()?.dropOwed?.({ actor, asker: MUTATE });
    if (dropped?.length) say(`${actor.name} back under the limit: the test for mutation is no longer owed`);
  }
  if (options?.skipCorruption) return;   // a test for mutation's loss, the card's give-back: no line, no new test
  if (old === undefined || v === old) return;
  if (v > old && !landing.has(actor.id)) await setCause(actor, null);
  await whisper(actor, E.privateLine({ value: v, max }));
  if (v > old) await checkLimit(actor);
}

// "> Do: sheet <PC>, corruption ..." (do.js, after its update made with skipCorruption and malusCorruption): the
// player's private line and the limit, and the line's answer
export async function afterSheet(actor, before, after) {
  cache.set(actor.id, after);
  const max = maxOf(actor), who = actor.name;
  if (!isPlayers(actor)) return "ok";
  if (after <= max) {
    if (markOf(actor) != null) await actor.unsetFlag("world", MARK);
    if (actor.getFlag?.("world", DUE)) await actor.unsetFlag("world", DUE);
    await tests()?.dropOwed?.({ actor, asker: MUTATE });
  }
  if (after > before) await setCause(actor, null);
  if (after !== before) await whisper(actor, E.privateLine({ value: after, max }));
  const head = `ok: ${who}'s Corruption is ${after} of ${max}${after !== before ? " (their player was told privately)" : ""}`;
  if (!(after > before) || !(after > max)) return head;
  const r = await checkLimit(actor);
  if (r.state === "owed") return `${head}: over the limit, the test for mutation is ${r.already ? "already owed" : "open in their player's window"} (code tells you the result)`;
  if (r.state === "away") return `${head}: over the limit, and their player is away: the test for mutation opens when they are back`;
  if (r.state === "refused") return `${head}: over the limit, and code could not open the test for mutation (${r.why}): call a Challenging (+0) Endurance test (Core p. 183)`;
  return head;
}

// a player back in the game: a test for mutation that waited for them opens
function onUserConnected(user, connected) {
  if (!connected || !isTable()) return;
  setTimeout(async () => {
    try {
      for (const a of G().actors ?? []) if (a.getFlag?.("world", DUE) && isPlayers(a)) {
        const r = await checkLimit(a);
        if (r.state === "none" && a.getFlag?.("world", DUE)) await a.unsetFlag("world", DUE);
      }
    } catch (e) { console.warn("Malus corruption | a player back", e); }
  }, 5000);
}

// The system's own test for mutation opens in whatever window changed the number (character.js checkCorruption): for
// a player's character, while a table window is in, code opens it instead, in the player's window, owed until rolled.
let guarded = false;
export function guardSystemLimit() {
  const proto = globalThis.CONFIG?.Actor?.dataModels?.character?.prototype;
  if (!proto || typeof proto.checkCorruption !== "function") return false;
  if (proto.checkCorruption.malusGuard) return (guarded = true);
  const own = proto.checkCorruption;
  const guard = function (...args) {
    try {
      if (isPlayers(this.parent) && tableDue()) { say(`the system's own test for mutation left to code (${this.parent.name})`); return undefined; }
    } catch (e) { console.warn("Malus corruption | guard", e); }
    return own.apply(this, args);
  };
  guard.malusGuard = true;
  proto.checkCorruption = guard;
  return (guarded = true);
}

// ---------------------------------------------------------------- tainted creatures in a fight
const taintOf = (actor) => [...(actor?.items ?? [])].find(E.isTaint) ?? null;
const fightOn = (scene) => [...(G().combats ?? [])].find((c) => (c.scene?.id ?? c.sceneId) === scene?.id && isFight(c)) ?? null;
// the system's "End Combat - Corruption" whisper (system/combat.js checkCorruption): nobody presses its links
function dropWhisper(doc) {
  try {
    if (doc?.speaker?.alias !== "End Combat - Corruption") return true;
    if (!/@Corruption\[/.test(String(doc.content ?? ""))) return true;
    say("dropped the system's End Combat - Corruption whisper");
    return false;
  } catch { return true; }
}
// every blow the fight engine settled that touched a tainted token is kept on the fight (fight.js settledInfo)
let writing = Promise.resolve();
function onSettled(info) {
  try {
    if (!G().user?.isGM) return;
    const b = E.blowOf(info);
    if (!b) return;
    const scene = G().scenes?.get?.(info.sceneId);
    const ta = scene?.tokens?.get?.(b.a), td = scene?.tokens?.get?.(b.d);
    if (!taintOf(ta?.actor) && !taintOf(td?.actor)) return;
    const c = fightOn(scene);
    if (!c) return;
    const key = info.handlerId ?? info.messageId ?? null;
    writing = writing.then(async () => {
      const had = [...(c.getFlag?.("world", CONTACT) ?? [])];
      if (key && had.some((x) => x.key === key)) return;
      await c.setFlag("world", CONTACT, [...had, { ...b, key }].slice(-200));
    }).catch((e) => console.warn("Malus corruption | a blow", e));
  } catch (e) { console.warn("Malus corruption | a blow", e); }
}
// a fight's end: who had real contact with a tainted creature, to the DM; nothing started
export function fightEndLine(c) {
  const all = [...(c?.combatants ?? [])];
  const tainted = [], pcs = [];
  for (const cb of all) {
    const actor = cb.actor ?? cb.token?.actor, tokenId = cb.tokenId ?? cb.token?.id;
    if (!actor || !tokenId) continue;
    const t = taintOf(actor);
    if (t) tainted.push({ id: tokenId, name: cb.token?.name ?? cb.name ?? actor.name, strength: E.strengthOf(t) });
    else if (isPlayers(actor) && !pcs.some((p) => p.name === actor.name)) pcs.push({ id: tokenId, name: actor.name });
  }
  const blows = c?.getFlag?.("world", CONTACT) ?? c?.flags?.world?.[CONTACT] ?? [];
  return E.taintedLine({ tainted, facts: E.contactFacts({ pcs, tainted, blows }) });
}
async function onCombatEnd(c) {
  try {
    if (!isTable() || !isFight(c)) return;
    const text = fightEndLine(c);
    if (!text) return;
    say(`fight's end: ${text.slice(0, 120)}`);
    await tell(text, sceneSpace(c.scene ?? G().scenes?.get?.(c.sceneId)), false);
  } catch (e) { console.warn("Malus corruption | a fight's end", e); }
}

// ---------------------------------------------------------------- the PC step's test (dm-kit/build-test/corruption)
const RUNS = {
  state: () => ({ build: BUILD, user: G().user.name, table: isTable(), guarded, lines: C.lines, log: C.log, whispers: C.whispers, groups: groups() }),
  reset: () => { C.lines = []; C.log = []; C.whispers = []; return true; },
  quiet: (on) => { C.quiet = !!on; return C.quiet; },
  limit: async (id) => { const a = G().actors.get(id); return a ? checkLimit(a) : { state: "refused", why: "no such actor" }; },
  seen: (id) => cache.get(id) ?? null,
  // the test windows open in this window (the PC step checks none opened at the table for a player's test)
  dialogs: () => [...(globalThis.foundry?.applications?.instances?.values?.() ?? [])].filter((x) => typeof x?.bypass === "function")
    .map((x) => ({ actor: x.actor?.name ?? null, title: x.title ?? x.options?.window?.title ?? "" })),
};
const asked = new Map();
export async function ask(run, args) {
  if (isTable()) return RUNS[run](args);
  const id = rid();
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => { asked.delete(id); reject(new Error("the table's window did not answer (is it reloaded since the push?)")); }, 30000);
    asked.set(id, (r) => { clearTimeout(t); asked.delete(id); r.error ? reject(new Error(r.error)) : resolve(r.value); });
    G().socket.emit(`module.${MOD}`, { corruptionAsk: { id, run, args, from: G().user.id } });
  });
}
async function onAsk(q) {
  if (!isTable() || !G().users.get(q?.from)?.isGM || !RUNS[q.run]) return;
  let reply;
  try { reply = { value: await RUNS[q.run](q.args) }; } catch (e) { reply = { error: String(e?.message ?? e) }; }
  G().socket.emit(`module.${MOD}`, { corruptionReply: { id: q.id, to: q.from, ...reply } });
}

// ---------------------------------------------------------------- start
let started = false;
export function initCorruption() {
  if (started) return;
  started = true;
  const H = globalThis.Hooks, T = tests();
  // by name, in every window: the table GM's runs them when an owed test is rolled
  T?.onResult?.(ASKER, onRolled);
  T?.onResult?.(MUTATE, onMutateRolled);
  guardSystemLimit();
  H.on("preCreateChatMessage", dropWhisper);
  H.on("updateActor", (a, ch, o) => { onUpdateActor(a, ch, o).catch((e) => console.warn("Malus corruption | a count", e)); });
  H.on("createActor", (a) => { if (a?.type === "character") cache.set(a.id, valueOf(a)); });
  H.on("malusFightSettled", onSettled);
  H.on("malusOwed", onOwedChanged);
  H.on("deleteCombat", onCombatEnd);
  H.on("userConnected", onUserConnected);
  G().socket.on(`module.${MOD}`, (msg) => {
    if (msg?.corruptionAsk) onAsk(msg.corruptionAsk);
    if (msg?.corruptionReply?.to === G().user.id) asked.get(msg.corruptionReply.id)?.(msg.corruptionReply);
  });
  for (const a of G().actors ?? []) if (a.type === "character") cache.set(a.id, valueOf(a));
  globalThis.MalusCorruption = Object.assign(C, { ask, line, afterSheet, checkLimit, fightEndLine, isTable, guardSystemLimit, engine: E });
  console.log(`Malus corruption | ready (${BUILD})`);
}
