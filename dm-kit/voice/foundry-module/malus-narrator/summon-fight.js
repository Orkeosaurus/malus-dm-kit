// Malus Narrator: summoned creatures in a fight (issue #176, brief project-files/briefs/summoning.md "In a fight").
// summon.js brings them and ends them; this file is their turns, in the table's Gamemaster window (offersFor: a player's).
// - They join the tracker with one Initiative roll for the group (combat.js joinGroup) and act on one turn (group-turn.js).
// - "Attack with all": every one of a group in reach of one foe strikes, each a normal attack of the fight engine's
//   (fight-attack.js npcAttack), all told in one line. A player's button; an NPC's group by the DM's "> Attack:" line.
// - A player's own creatures are never moved or sent at anybody by the DM's lines.
// - A swarm (Creeping Menace) is code's: it goes for its one target on its turn, and the tracker goes on. Its caster's Action
//   and a Charm Animal Test send it at another.
// - Vanhel's Call: a free Move or a free Action, now, for the Undead that stand there already.
// - A group whose player is away holds its place: the tracker goes on.
// Campaign-neutral. On a mock: tools/test/summon-turns.test.mjs.
import * as E from "./summon-engine.js";
import * as A from "./area-engine.js";
import * as O from "./area-ops.js";
import { npcAttack, isOut, tellDM, stoodStill, takeTurn, noteActed, spentAction, roundAndNext, withSheets, isDown, until, F, RUN } from "./fight.js";
import { groupOf, isUp, roundKey } from "./group-turn.js";
import { summonOf, isLent } from "./party.js";
import { turnWords, TURN_WORDS } from "./rounds-engine.js";
import { setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { records, recOf, save, inTurn, ask, liveOf, isLive, anyIn, tell, finish } from "./summon.js";

const { G, lc, isTable, byId, centreOf, perYard } = O;
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const warn = (e, what) => console.warn(`Malus summoning | ${what}`, e);
const NPC = () => globalThis.MalusNPC ?? {};
const fightOn = (scene) => NPC().fightOn?.(scene) ?? null;
const BLOW_MS = 5 * 60e3;              // how long a blow waits for a player's defence (as a run of the DM's lines does)
const nounFor = (rec, n) => { const w = E.nounOf(rec); return E.groupWord(n, w.one, w.many); };
const Cap = (s) => String(s ?? "").charAt(0).toUpperCase() + String(s ?? "").slice(1);
const prone = (t) => { try { return !!t.actor?.hasCondition?.("prone"); } catch { return false; } };
const inReach = (a, b) => { try { return !!NPC().apart?.(a, b)?.reach; } catch { return false; } };
export const T = { blowMs: BLOW_MS, played: null, byCode: new Set(), chain: Promise.resolve() };

// ---------------------------------------------------------------- they come in
// made: their tokens -> the words
export async function join(rec, scene, combat, made) {
  const C = globalThis.MalusCombat;
  if (!C?.join) return `Add them to the fight: "> Combat: add ${made[0]?.name ?? rec.one}".`;
  const like = [...(combat.combatants ?? [])].find((cb) => groupOf(cb) === rec.id)?.initiative ?? null;
  // raised as the last Round ended: whoever goes before everybody else goes first in this one
  const r = await C.join(combat, scene, made, { like, first: !!rec.risen });
  await save();
  if (!r.made.length) return "";
  const at = combat.combatants.get(r.made[0].id)?.initiative, one = made.length === 1, now = num(combat.round, 1);
  const from = Math.max(num(rec.from?.round), r.passed ? now + 1 : now);
  return `${one ? "It is" : "They are"} on the tracker${at != null ? ` at Initiative ${Math.floor(num(at))}` : ""}, ${one ? "" : "all on one turn, "}${from > now ? `from Round ${from}` : `and act${one ? "s" : ""} this Round`}.${r.psych ?? ""}`;
}

// ---------------------------------------------------------------- blows in one go
const UNDONE = /could not be finished by code/;       // (it names nobody: while they strike, it is one of theirs)
const NAMED = /^\s*\[[^\]]*\]\s*/, SHEETS = "\n[Turn sheets, from the DM Helper.";
const plain = (text) => { const t = String(text ?? ""), k = t.indexOf(SHEETS); return (k < 0 ? t : t.slice(0, k)).replace(NAMED, "").replace(TURN_WORDS, "").trim(); };
// each of these strikes at the target, one after the other, their results kept together. free: the ids of those whose blow is
// one more than their Action -> {blows, notes, struck: the ids of those that struck}
async function strikes({ attackers, target, mode, a = {}, free = [] }) {
  const ids = new Set(attackers.map((t) => t.id)), names = attackers.map((t) => t.name), blows = [], notes = [], struck = [];
  const g = { lines: [], takes: (_mode, text, blow) => (blow ? ids.has(blow.attacker?.tokenId) : UNDONE.test(text) || names.some((n) => String(text).includes(n))) };
  F.gather = g;
  try {
    for (const [i, t] of attackers.entries()) {
      if (isDown(target)) { notes.push(`${target.name} is down: ${E.plural(attackers.length - i, "of them", "of them")} had nobody left to strike.`); break; }
      if (isDown(t)) continue;
      const from = g.lines.length;
      T.byCode.add(t.id);
      await npcAttack({ modifier: 0, notes: [], weapon: null, ...a, attacker: t.name, target: target.name, from: t, to: target, ...(free.includes(t.id) ? { extra: true, keeps: true } : {}) }, mode);
      struck.push(t.id);
      if (!(await until(() => g.lines.length > from, T.blowMs, 50))) { notes.push(`${t.name}'s blow waits for a defence not rolled yet: its result comes by itself.`); continue; }
      const got = g.lines.slice(from), hit = got.find((x) => x.blow) ?? null;
      for (const x of got.filter((y) => y !== hit)) notes.push(plain(x.text));
      if (hit) { const b = hit.blow; blows.push({ name: t.name, hit: b.hit, part: b.part, lost: b.lost, before: b.before, after: b.after, why: b.why || null, text: plain(hit.text) }); }
    }
  } finally { if (F.gather === g) F.gather = null; }
  return { blows, notes, struck };
}
// blows of one group are one thing at a time in this window, beside the spells' own chain (a blow may wait minutes)
const inLine = (fn) => { const p = T.chain.then(fn); T.chain = p.catch((e) => warn(e, "a group's blows")); return p; };

// who of a record may strike now: their Action not made this Round, or one a spell gave them free
const struckIn = (rec, c) => (rec.struck?.key === roundKey(c) ? rec.struck.ids : []);
const freeIn = (rec, c) => (rec.free?.key === roundKey(c) ? rec.free.ids : []);
const canStrike = (rec, c, t, up) => freeIn(rec, c).includes(t.id) || (up && !struckIn(rec, c).includes(t.id));
// a blow each: the free one a spell gave them goes first, and leaves them their own
async function spend(rec, c, ids) {
  const key = roundKey(c), free = freeIn(rec, c);
  rec.struck = { key, ids: [...new Set([...struckIn(rec, c), ...ids.filter((id) => !free.includes(id))])] };
  if (free.length) rec.free = { key, ids: free.filter((id) => !ids.includes(id)) };
  await save();
}
// a whole group at one foe. a: the DM's words for it (a modifier, a charge) -> {text} (why not) | {told}
async function groupStrikes(rec, target, { a = {}, mode = rec.mode } = {}) {
  const scene = target.parent, c = fightOn(scene), live = liveOf(rec).filter((t) => t.parent?.id === scene?.id), up = !!c && live.some((t) => isUp(c, t.id)) , who = E.nounOf(rec), free = c ? freeIn(rec, c) : [];
  if (!live.length) return { text: `none of ${rec.caster}'s ${who.many} stands on this map` };
  const spent = (t) => (c ? spentAction(c, t.id) : false);
  // a player's by the record (their own window reads it); an NPC's by the fight's, as any foe's Action. A free one now, on
  // nobody's turn, is for those alone who have it
  const own = (t) => (rec.players.length ? !c || canStrike(rec, c, t, up) : !spent(t) && (up || !free.length));
  const able = live.filter((t) => (free.includes(t.id) || own(t)) && NPC().allowanceFor?.(t)?.action !== false);
  if (!able.length) return { text: `${live.length === 1 ? "it has" : "all of them have"} made ${live.length === 1 ? "its" : "their"} attack this Round` };
  const near = able.filter((t) => inReach(t, target));
  if (!near.length) return { text: `none of them is in reach of ${target.name}: move them there first` };
  if (c && near.some((t) => !free.includes(t.id))) await takeTurn(scene, live[0].id);
  const { blows, notes, struck } = await strikes({ attackers: near, target, mode, a, free });
  if (c) await spend(rec, c, struck);
  // a player's group has the turn till each has struck or its player ends it; an NPC's is through with the DM's one line
  const next = c ? roundAndNext(scene, near[0].id, { done: rec.players.length ? struckIn(rec, c) : true }) : null;
  const w = near.length < able.length ? [`${E.plural(able.length - near.length, "more", "more")} of them not in reach.`] : [];
  const text = blows.length ? E.blowsText({ one: near.length === 1, whose: `${rec.caster}'s ${near.length === 1 ? near[0].name : who.many}`, target: target.name, blows, notes: [...notes, ...w], tail: turnWords(next) }) : [...notes, turnWords(next)].filter(Boolean).join(" ");
  await tellDM(mode, withSheets(`${E.TAG} ${text}`, next));
  return { told: true };
}

// ---------------------------------------------------------------- the DM's lines
// which record "the Skeletons of Cult Magus" means on this map | null
export function named(scene, text) {
  const g = E.groupNamed(text), w = lc(g?.caster);
  if (!g) return null;
  return records().filter((r) => r.sceneId === scene?.id && r.state === "here" && E.answersTo(r, g.what)).find((r) => { const c = lc(r.caster); return c === w || c.startsWith(`${w} `); }) ?? null;
}
const theirs = (rec, name) => `${name} ${name === E.nounOf(rec).many ? "are" : "is"} ${rec.caster}'s player's to move and strike with (their spell called ${name === E.nounOf(rec).many ? "them" : "it"} up): never by your line`;
// "> Move:": {refuse} (a player's own) | {ids} (a whole group of an NPC's) | null (any other token)
export function moveWho(scene, who) {
  const t = [...(scene?.tokens ?? [])].find((x) => lc(x.name) === lc(who)), rec = t ? recOf(summonOf(t)?.id) : named(scene, who);
  if (t ? isLent(t) : rec?.hold === "full" && rec.players.length) return rec ? { refuse: theirs(rec, t?.name ?? E.nounOf(rec).many) } : null;
  return !t && rec ? { ids: liveOf(rec).map((x) => x.id) } : null;
}
// "> Attack:": null (not for us) | {refuse} | {told}
export async function dmAttack({ a, at, tt, scene, mode }) {
  if (at) { const rec = isLent(at) ? recOf(summonOf(at).id) : null; return rec ? { refuse: `${theirs(rec, at.name)}.` } : null; }
  const rec = named(scene, a.attacker);
  if (!rec) return null;
  if (rec.players.length && rec.hold === "full") return { refuse: `${theirs(rec, E.nounOf(rec).many)}.` };
  if (rec.hold === "swarm") return { refuse: `code strikes with ${rec.caster}'s swarms on their own turn; "> Do: summon send ${rec.caster} at <target>" sends them at another.` };
  if (!tt?.actor) return { refuse: `no single token "${a.target}" on ${scene.name}.` };
  if (isOut(tt)) return { refuse: `${tt.name} is out of this encounter.` };
  const { attacker: _at, target: _tt, second: _s, ram: _r, ...words } = a;
  const r = await inLine(() => groupStrikes(rec, tt, { a: words, mode }));
  return r.text ? { refuse: `${r.text}.` } : r;
}

// ---------------------------------------------------------------- a swarm's own turn
export async function setOn(rec, scene, made) {
  const c = fightOn(scene);
  for (const t of made) { const at = byId(scene, rec.tokens.find((x) => x.id === t.id)?.target); if (c && at) { try { await NPC().noteMelee?.(t, at, c.round, c); } catch (e) { warn(e, "Engaged at once"); } } }
  return `${made.length === 1 ? "It is" : "Each is"} Engaged with its target at once${c ? "" : "; no fight is running, so start one and they strike on their turn"}.`;
}
async function swarmTurn(c, rec) {
  const key = `${roundKey(c)}:${rec.id}`;
  if (T.played === key) return;
  T.played = key;
  await until(() => !RUN.on, T.blowMs, 100);                               // the reply that brought the tracker here plays out first
  const mine = () => groupOf(c.combatant) === rec.id && records().includes(rec);
  if (!mine()) return;
  // first in the order, the Round that ended was its last: the look at the Round's end comes a moment later than this
  if (A.endsNow(rec.ends, { combat: c, worldTime: NPC().clockNow?.().now ?? 0, done: num(c.round, 1) - 1 }).over) { await inTurn(() => (records().includes(rec) ? finish(rec, "it has run its time") : null)); return; }
  const scene = c.scene, said = [], by = new Map();
  for (const t of liveOf(rec)) {
    const x = rec.tokens.find((y) => y.id === t.id), at = byId(scene, x?.target);
    if (!at?.actor || isDown(at) || NPC().isGone?.(at)) { said.push(`${t.name} has nobody left to go for: its caster's Action and a Charm Animal Test send it at another.`); continue; }
    if (!inReach(t, at)) {
      const m = G().macros?.getName?.("Scene Maker"), args = { action: "move", who: [t.id], to: { near: at.id }, place: scene.id, line: true, by: "summon", quiet: true };
      let how = "";
      try { how = String((await m?.execute?.({ args, ...args })) ?? ""); } catch (e) { warn(e, "a swarm's walk"); }
      if (!inReach(t, at)) { said.push(`${t.name} could not reach ${at.name}${/^ok/i.test(how) || !how ? "" : ` (${how.slice(0, 120)})`}.`); continue; }
    }
    by.set(at.id, [...(by.get(at.id) ?? []), t]);
  }
  for (const [id, some] of by) {
    const at = byId(scene, id), able = some.filter((t) => NPC().allowanceFor?.(t)?.action !== false);
    if (!able.length) { said.push(`${E.listNames(some.map((t) => t.name))} cannot act.`); continue; }
    const { blows, notes } = await strikes({ attackers: able, target: at, mode: rec.mode });
    said.push(blows.length ? E.blowsText({ one: able.length === 1, whose: `${rec.caster}'s ${able.length === 1 ? able[0].name : E.nounOf(rec).many}`, target: at.name, blows, notes }) : notes.join(" "));
  }
  if (mine()) await c.nextTurn();
  if (await stoodStill(rec.mode, c, said.join(" "))) return;   // (nobody did a thing for a Round, in a fight no player character stands in: #226)
  const f = roundAndNext(scene, null);
  await tellDM(rec.mode, withSheets(`${E.TAG} ${[...said, `Their turn is done.`, turnWords(f)].filter(Boolean).join(" ")}`, f));
}
// their player is away: they hold their place, and the fight does not wait for them. Not when all who stand are such groups
const held = (cb) => { const rec = isLent(cb) ? recOf(summonOf(cb).id) : null; return rec?.hold === "full" && rec.players.length > 0 && !anyIn(rec) ? rec : null; };
async function holdPlace(c, rec) {
  const key = `${roundKey(c)}:${rec.id}`;
  if (T.played === key) return;
  T.played = key;
  await until(() => !RUN.on, T.blowMs, 100);
  if (held(c.combatant) !== rec || ![...(c.turns ?? [])].some((cb) => !(cb.isDefeated ?? cb.defeated) && !held(cb))) return;
  const n = liveOf(rec).length;
  await c.nextTurn();
  const f = roundAndNext(c.scene, null), text = `${E.whoseWords(rec, n)} hold${n === 1 ? "s its" : " their"} place: their player is away. ${turnWords(f)}`;
  if (f.nextPC) await tell(rec.mode, text); else await tellDM(rec.mode, withSheets(`${E.TAG} ${text}`, f));
}
// the caster's Action and a Challenging (+0) Charm Animal Test (Core p. 255) -> the words
export async function send(rec, scene, target, { which = null } = {}) {
  const live = liveOf(rec).filter((t) => !which?.length || which.includes(t.id)), row = E.rowOf(rec.key).retarget, ct = byId(scene, rec.casterId), T1 = globalThis.MalusTests;
  if (!live.length) return "none of its swarms is left";
  if (!ct?.actor) return `${rec.caster} is not on this map`;
  if (!target?.actor || isDown(target)) return "that is nobody they could go for";
  const c = fightOn(scene);
  if (c && spentAction(c, ct.id)) return `${rec.caster} has made their Action this Round`;
  const d = { kind: "swarm", id: rec.id, to: target.id, which: live.map((t) => t.id) };
  const r = await T1?.giveTest?.(ct.actor, { skill: row.skill, difficulty: row.difficulty, why: `to send the ${E.plural(live.length, "swarm")} at ${target.name}`, asker: E.ASKER, turn: true, data: d });
  if (c && ["owed", "rolled"].includes(r?.state)) noteActed(scene, ct.id);
  if (r?.state === "rolled") return turned(rec, d, r.result);
  return r?.state === "owed" ? `${rec.caster}'s Charm Animal Test is on their player's gold button` : `the Charm Animal Test could not be rolled (${r?.state === "away" ? "their player is away" : r?.why ?? "the test engine is not loaded"})`;
}
export async function turned(rec, d, result) {
  const scene = G().scenes?.get?.(rec.sceneId), at = byId(scene, d.to), live = liveOf(rec).filter((t) => d.which.includes(t.id));
  const head = `Charm Animal (${E.rolledWords(result)}): `;
  if (!result.ok) return `${head}the swarm keeps to its target.`;
  if (!at?.actor || !live.length) return `${head}it worked, but there is nobody to send or to go for now.`;
  for (const x of rec.tokens) if (d.which.includes(x.id)) x.target = at.id;
  await save();
  return `${head}${E.listNames(live.map((t) => t.name))} ${live.length === 1 ? "goes" : "go"} for ${at.name} from ${live.length === 1 ? "its" : "their"} next turn: code moves and strikes.`;
}

// ---------------------------------------------------------------- Vanhel's Call
// n Undead of the caster's side in range, the nearest first, get one free Move or Action now -> the words
export async function stir({ scene, ct, pc, choice, count, range }) {
  if (!ct) return "Its caster has no token on this map: give the free Move or Action by the spell's text.";
  const from = centreOf(ct), per = perYard(scene), side = O.sideOf(ct), c = fightOn(scene), what = choice === "move" ? "Move" : "Action";
  const all = [...(scene.tokens ?? [])].filter((t) => t.id !== ct.id && isLive(t) && O.sideOf(t) === side && O.kindOf(t.actor).undead && (!t.hidden || !pc))
    .map((t) => ({ t, yards: A.yardsApart(from, centreOf(t), per) })).filter((x) => !range || x.yards <= range + A.SLACK).sort((a, b) => a.yards - b.yards).slice(0, count.all).map((x) => x.t);
  if (!all.length) return `No Undead of ${ct.name}'s side stand in range: nobody stirs.`;
  const lent = all.filter(isLent), own = all.filter((t) => !isLent(t)), out = [`${Cap(E.numWord(all.length))} of up to ${count.all} Undead get a free ${what} now, in range of ${ct.name}${all.length < 13 ? `: ${E.listNames(all.map((t) => t.name))}` : ""}.`];
  if (count.capped) out.push("One extra batch at most: each step of the overcast table is bought once a cast.");
  if (!c) return `${out[0]} No fight is running, so it changes nothing by the numbers: tell it as it is.`;
  for (const t of lent) if (choice === "move") { try { await globalThis.MalusMoveLimit?.free?.(t, num(NPC().allowanceOf?.(t.actor)?.walk)); } catch (e) { warn(e, "a free Move"); } }
  if (choice === "action") {
    for (const rec of records()) { const ids = rec.tokens.map((x) => x.id).filter((id) => all.some((t) => t.id === id)); if (ids.length) rec.free = { key: roundKey(c), ids: [...new Set([...freeIn(rec, c), ...ids])] }; }
    await save();
  }
  if (lent.length) out.push(`${E.plural(lent.length, "is", "are")} their player's: ${choice === "move" ? "the yards of a Walk are added to what each may move" : "their Attack button is there now, on nobody's turn"}. Wait for them.`);
  if (own.length) out.push(choice === "move" ? `${own.length === all.length ? "They" : "The rest"} are yours: one "> Move: <name> to <place>, walk" each, now.` : `${own.length === all.length ? "They" : "The rest"} are yours: "> Attack: <name> on <target>, extra", or for all that one spell called up "> Attack: the <creatures> of <caster> on <target>", now.`);
  return out.join(" ");
}

// ---------------------------------------------------------------- the player's panel
const myTarget = () => { const t = [...(G().user?.targets ?? [])][0]; return t?.document ?? t ?? null; };
export function offersFor(rec, scene, fight) {
  const live = liveOf(rec), out = [], at = myTarget();
  if (!live.length) return out;
  if (rec.hold === "swarm") {
    const up = !fight || fight.combatant?.tokenId === rec.casterId;
    if (up) out.push({ label: at ? `Send the ${E.plural(live.length, "swarm").replace(/^1 /, "")} at ${at.name} (Charm Animal)` : "Swarm: target someone (T) to send it at them", title: "Your Action and a Challenging (+0) Charm Animal Test (Core p. 255). Select some of the swarms on the map to send only those.",
      run: () => (at ? ask({ do: "send", rec: rec.id, target: at.id, tokens: live.filter((t) => t.object?.controlled).map((t) => t.id) }) : null) });
    return out;
  }
  if (!fight || rec.hold !== "full") return out;
  const up = live.some((t) => isUp(fight, t.id)), able = live.filter((t) => canStrike(rec, fight, t, up)), name = Cap(nounFor(rec, live.length));
  if (able.length) {
    const foe = at && !live.some((t) => t.id === at.id) ? at : null, near = foe ? able.filter((t) => inReach(t, foe)) : [];
    out.push({ label: foe ? `${name}: attack ${foe.name} (${near.length} of ${able.length} in reach)` : `${name}: target a foe (T) to attack with all in reach`,
      title: "Every one of them that is in reach of the foe you target strikes it, all rolled in one go. One alone attacks from its own sheet (double-click it).",
      run: () => (foe && near.length ? ask({ do: "attack", rec: rec.id, target: foe.id }) : null) });
  }
  const down = up ? live.filter(prone) : [];
  if (down.length) out.push({ label: `${Cap(nounFor(rec, down.length))}: stand up`, title: `${down.length === 1 ? "It lies" : "They lie"} Prone: standing up is the whole Move this Round (Core p. 169).`, run: () => ask({ do: "stand", rec: rec.id }) });
  if (up) out.push({ label: `${name}: done`, title: "Their turn is over: the fight moves on.", run: () => { const r = globalThis.MalusHands?.endMyTurn?.(); return r; } });
  return out;
}
// the table's window: a click there -> {text} (a warning) | {} | null (not ours)
export async function onClick(q, rec) {
  const scene = G().scenes?.get?.(rec.sceneId), c = fightOn(scene);
  if (q.do === "send") { const text = await inTurn(() => send(rec, scene, byId(scene, q.target), { which: q.tokens })); return /gold button/.test(text) ? {} : { text: `${Cap(text)}.`.replace(/\.\.$/, ".") }; }
  if (q.do === "stand") {
    if (!c || !liveOf(rec).some((t) => isUp(c, t.id))) return { text: "It is not their turn." };
    for (const t of liveOf(rec).filter(prone)) { try { await t.actor.removeCondition("prone"); await globalThis.MalusMoveLimit?.stood?.(t); } catch (e) { warn(e, "standing up"); } }
    return {};
  }
  if (q.do !== "attack") return null;
  const target = byId(scene, q.target);
  if (!target?.actor || (target.hidden) || rec.tokens.some((x) => x.id === target.id)) return { text: "That is nobody they could attack." };
  if (isOut(target)) return { text: `${target.name} is out of this encounter.` };
  if (!c) return { text: "No fight is running: say what they do, and the DM starts one." };
  if (T.busy === rec.id) return { text: "Their blows are being rolled already." };
  T.busy = rec.id;
  // (not waited for: a blow may stand minutes for a player's defence, and the button's answer is due sooner)
  const p = inLine(() => groupStrikes(rec, target)).finally(() => { T.busy = null; });
  const r = await Promise.race([p, new Promise((done) => setTimeout(() => done({}), T.answerMs ?? 3000))]);
  return r?.text ? { text: `${Cap(r.text)}.` } : {};
}

// ---------------------------------------------------------------- start
// the turns code plays: a swarm's, and a group's whose player is away
function onTurn(c) {
  const f = summonOf(c.combatant), swarm = f?.hold === "swarm" ? recOf(f.id) : null, away = held(c.combatant);
  if (swarm) inLine(() => swarmTurn(c, swarm)); else if (away) inLine(() => holdPlace(c, away));
}
export function initSummonFight(H = globalThis.Hooks) {
  Object.assign(T, { played: null, byCode: new Set(), chain: Promise.resolve(), busy: null });
  if (!H?.on) return;
  H.on("updateCombat", (c, ch) => {
    if (!isTable() || !("turn" in (ch ?? {}) || "round" in (ch ?? {}))) return;
    T.byCode.clear();
    onTurn(c);
  });
  H.on("userConnected", (_u, on) => { const c = isTable() && !on ? fightOn(G().scenes?.active) : null; if (c && held(c.combatant)) onTurn(c); });
  // one of a player's that struck from its own sheet has made its attack too; one that code rolled is counted there
  H.on("malusFightSettled", (x) => {
    if (T.byCode.delete(x?.attacker?.tokenId)) return;
    const scene = G().scenes?.get?.(x?.sceneId), t = byId(scene, x?.attacker?.tokenId), rec = isTable() && isLent(t) ? recOf(summonOf(t).id) : null, c = fightOn(scene);
    if (rec && c) spend(rec, c, [t.id]).catch((e) => warn(e, "a blow noted"));
  });
}
