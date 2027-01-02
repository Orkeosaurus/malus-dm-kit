// Fights by code (fight.js), a part: The DM's replies: read every 2 seconds, a reply's lines played in the order written.
// fight.js holds the map of the parts and passes on what other files import.
import { waitedLine, combatRefused, stopNote, withNote, BEAT_MS, RUN_WAIT_MS } from "./blows-engine.js";   // routine blows told by code (#88), the sheet-rolled attack kept (#88 Build 2)
import { npcAttack } from "./fight-attack.js";
import { secondAction } from "./fight-chain.js";
import { namedDamage } from "./fight-harm.js";
import { firstName, normName, fightPart, attackTarget, tokenNamed, parseAttackLine, parseDamageLine } from "./fight-lines.js";
import { testShotRefusal } from "./fight-odds.js";
import { callOff } from "./fight-settle.js";
import { playersScene, want, tellDM, playedRun, BRIDGE, isTableGM, engineOn, until, fightOn, lostAction, sleep, RUN, stopAt, halted, hasActed, wake, beforeIt, isPCActor } from "./fight-table.js";
import { refusedLine, offLine, secondActionLine, beforeTurnLine, haltedLine, shortWalk, fellShort, calledOffLine, noCallOff } from "./fight-words.js";
import { isLent, summonOf } from "./party.js";   // a spell's creatures (#176)
import { bookmark, repliesPath, newReplies } from "./table.js";   // the table's window: its start, and what it hands on (#135)

// "> Test for <PC>: Attack on <token>, ..., defend: <skill> | free | charge": remember the words for that attack
export function noteTestLine(line) {
  const m = String(line ?? "").trim().replace(/\*+/g, "").match(/^>\s*Test(?:\s+for\s+([^:]+?))?\s*:\s*(.+)$/i);
  if (!m) return null;
  const [head, ...parts] = m[2].split(/\s*[,;]\s*(?![^()]*\))/);
  const { on } = attackTarget(head);
  if (!on) return null;
  const w = {};
  for (const p of parts) Object.assign(w, fightPart(p) ?? {});
  if (!w.defend && !w.free) return null;
  const who = String(m[1] ?? "").split(/\s*(?:,|&|\band\b)\s*/i).map((s) => s.trim()).filter(Boolean);
  // under the token's own name ("Attack on Bandit" is the token "Bandit 2"), as takeWanted reads it
  const scene = (() => { try { return playersScene(); } catch { return null; } })();
  const tok = scene ? tokenNamed(scene.tokens?.contents ?? [...(scene.tokens ?? [])], on) : null;
  for (const n of who) want(firstName(n), tok?.name ?? on, w);
  return { who, on, ...w };
}

// the three magic lines (#93): magic.js casts, in the table GM's window, whatever fights by code's switch says (a spell
// is no attack); it answers the DM through tellDM, so a run stops on it like any result that is not a routine blow
const MAGIC = /^\s*[*_`]*\s*>\s*[*_`]*\s*(?:Cast|Channel|Pray)\s*[*_`]*\s*:/i;
async function magicLine(line, mode) {
  const text = line.trim().replace(/\*+/g, "");
  if (!globalThis.MalusMagic?.line) return tellDM(mode, refusedLine(text, "magic by code is not loaded in the table's window (F5 there)."));
  return globalThis.MalusMagic.line(text, mode);
}

// "> Heal: <token>, N[, reason]" (#94): sick.js gives the Wounds back whatever fights by code's switch says; a line that
// worked is one digest line (no turn), one that could not is told like any refused line
const HEAL = /^\s*[*_`]*\s*>\s*[*_`]*\s*Heal\s*[*_`]*\s*:/i;
async function healLine(line, mode) {
  const text = line.trim().replace(/\*+/g, "");
  if (!globalThis.MalusSick?.healLine) return tellDM(mode, refusedLine(text, "disease and healing is not loaded in the table's window (F5 there)."));
  const r = await globalThis.MalusSick.healLine(text, mode);
  if (!r?.ok) return tellDM(mode, refusedLine(text, `${r?.why ?? "it failed"}.`));
  return null;
}

// a foe's second Action in one Round: refused, and the DM hears so (#141); so is one before its turn has come (#203) -> whether it was
async function onceARound(a, line, mode) {
  const scene = playersScene(), td = scene ? tokenNamed(scene.tokens.contents ?? [...scene.tokens], a.attacker) : null, who = secondAction(a, scene);
  if (who) await tellDM(mode, secondActionLine(line.trim().replace(/\*+/g, ""), who, { lost: lostAction(fightOn(scene), td?.id) }));
  return !!who || await beforeItsTurn(a, td, line, mode);
}
// "the Skeletons of <caster>": one of those a line names together (summon-fight.js, #176), whose one turn is all of theirs
function firstOf(scene, who) {
  const rec = globalThis.MalusSummon?.fight?.named?.(scene, who), cb = rec ? (fightOn(scene)?.turns ?? []).find((t) => summonOf(t)?.id === rec.id) : null;
  return cb ? cb.token ?? scene.tokens.get(cb.tokenId) : null;
}
async function beforeItsTurn(a, td, line, mode) {
  if (a.free || a.second || a.furious || a.extra || a.ram) return false;
  const scene = td?.parent ?? playersScene(), one = td ?? firstOf(scene, a.attacker);
  if (!one?.actor || isPCActor(one.actor) || isLent(one) || summonOf(one)?.hold === "swarm") return false;   // (a player's creatures and a swarm: never by the DM's line)
  const it = await beforeIt(scene, one.id);
  if (it) await tellDM(mode, beforeTurnLine(line.trim().replace(/\*+/g, ""), td?.name ?? a.attacker, it));
  return !!it;
}

// how far the table has come in each mode's replies: the next table's window goes on from there (#135)
const place = { campaign: bookmark("fight lines campaign"), tutorial: bookmark("fight lines tutorial") };
let lines = 0;                       // replies whose lines are being played, or wait for the ones before them
export const linesPlaying = () => lines > 0;
export async function pollDM() {
  if (!isTableGM()) return;
  const on = engineOn();
  for (const mode of ["campaign", "tutorial"]) {
    let st;
    const from = place[mode].get();
    try { st = await (await fetch(BRIDGE + repliesPath("fight", mode, from), { cache: "no-store" })).json(); } catch { return; }
    // the table passed on, or an earlier look read the same replies, while the bridge answered: they are played there
    if (!isTableGM() || place[mode].get() !== from) return;
    stopAt[mode] = Math.max(stopAt[mode], Number(st.stopAt) || 0);   // (a bridge started again has forgotten it: a run still under way has not)
    place[mode].set(st.count);
    const replies = newReplies(st, from);
    if (!replies.length) continue;
    lines++;
    try { await playReplies(replies, mode, on); } finally { lines--; }
  }
}
// "> Attack: <foe> on <PC>, called off" (#209): the players stopped the blow that waits for that PC's defence. Done before anything
// else of the reply, and never behind the run that waits for that very blow: that run ends, and the DM hears which of its
// lines were not played. A turn of its own only when the reply plays no other fight line. -> the reply without these lines
const isOff = (line) => !!parseAttackLine(line)?.off;
export async function callOffs(e, mode, on) {
  const own = Array.isArray(e.orders) && e.orders.length > 0, text = String(e.text ?? "").split("\n");
  const offs = (own ? e.orders.map((o) => String(o.line ?? "")) : text).filter(isOff);
  if (!offs.length) return e;
  const left = { ...e, text: text.filter((l) => !isOff(l)).join("\n"), ...(own ? { orders: e.orders.filter((o) => !isOff(o.line)) } : {}) };
  for (const line of offs) {
    try { await offOne(line.trim().replace(/\*+/g, ""), mode, on, !!left.orders?.length); } catch (err) {
      console.error("Malus fight |", line, err);
      await tellDM(mode, refusedLine(line.trim(), `it failed in Foundry (${err?.message ?? err}).`));
    }
  }
  return left;
}
async function offOne(line, mode, on, more) {
  if (!on) return tellDM(mode, offLine(line));
  const a = parseAttackLine(line), scene = playersScene(), toks = scene ? scene.tokens.contents ?? [...scene.tokens] : [];
  const from = tokenNamed(toks, a.attacker), to = tokenNamed(toks, a.target), foe = from?.name ?? a.attacker, pc = to?.name ?? a.target;
  const waits = RUN.on && RUN.mode === mode && !RUN.stopped ? parseAttackLine(RUN.orders[RUN.i]?.line) : null;
  const mine = !!waits && !!from && !!to && tokenNamed(toks, waits.attacker)?.id === from.id && tokenNamed(toks, waits.target)?.id === to.id;
  const c = fightOn(scene);
  if (mine) RUN.stopped = true;      // before the blow is let go: the run goes no further
  if (!(from && to && await callOff(from, to))) {
    if (mine) RUN.stopped = false;
    return tellDM(mode, noCallOff(line, foe, pc));
  }
  const said = withNote(calledOffLine({ foe, pc, acted: !!c && hasActed(c, from.id) }), mine ? stopNote(RUN.orders, RUN.i) : "");
  if (!more) return tellDM(mode, said);
  return globalThis.DMHelperWatch?.say?.(said, mode);
}
async function playReplies(history, mode, on) {
  for (let e of history) {
    if (e.role !== "dm") continue;
    e = await callOffs(e, mode, on);
    if (Array.isArray(e.orders) && e.orders.length) {   // #88: in the order written, one reply after the other (a run can take minutes)
      lines++;
      RUN.playing = RUN.playing.then(() => playOrders(e, mode, on)).catch((err) => console.error("Malus fight | run", err)).finally(() => { lines--; });
      continue;
    }
    // "> Combat: start" before an attack in the same reply: combat.js starts the fight first, so the round counts
    let starting = /^\s*>\s*Combat:\s*start\b/im.test(String(e.text ?? ""));
    let moved = e.doSeq == null;     // the same reply's "> Move:" and "> NPC:" lines run first (npc.js ran, issue #24)
    for (const line of String(e.text ?? "").split("\n")) {
      try {
        if (MAGIC.test(line)) { await magicLine(line, mode); continue; }   // "> Cast:", "> Channel:", "> Pray:" (#93)
        if (HEAL.test(line)) { await healLine(line, mode); continue; }     // "> Heal: <token>, N" (#94)
        const a = parseAttackLine(line), d = a ? null : parseDamageLine(line);
        if ((a || d) && !on) { await tellDM(mode, offLine(line.trim().replace(/\*+/g, ""))); continue; }
        if (a && starting) { starting = false; await until(() => fightOn(playersScene()), 15000, 250); }
        if (a && !moved) { moved = true; try { await globalThis.MalusNPC?.ran?.(e.doSeq, 60000); } catch {} }
        if (a) { if (!(await onceARound(a, line, mode))) await npcAttack(a, mode); continue; }
        if (d) { await namedDamage(d, mode, { began: e.began != null ? Number(e.began) * 1000 : null, line }); continue; }
        const shut = on ? testShotRefusal(line) : null;   // an Engaged PC's bow: told to the DM, nothing offered (#85)
        if (shut) { await tellDM(mode, shut); continue; }
        if (on) noteTestLine(line);
      } catch (err) {
        console.error("Malus fight |", line, err);
        await tellDM(mode, refusedLine(line.trim().replace(/^>\s*/, "> "), `it failed in Foundry (${err?.message ?? err}).`));
      }
    }
  }
}

// Does this foe attack in the same reply before the tracker goes on?
function strikesNext(orders, i, name) {
  const rest = orders.slice(i + 1), end = rest.findIndex((o) => o.k === "combat");
  return rest.slice(0, end < 0 ? rest.length : end).some((o) => o.k === "attack" && normName(parseAttackLine(o.line)?.attacker) === normName(name));
}

// A reply's fight lines played in the order written, each waiting for the one before (#88, "Runs"). e.orders comes from
// the bridge: [{k: "move" | "attack" | "damage" | "combat", line}], the "> Move:" lines written after the first attack
// or "> Combat:" line among them (the ones before it ran with the reply's Do lines, as ever). A result code told lets
// the run go on after a beat; anything that gives the holder a turn stops it (tellDM adds the lines not played).
// At its end the holder gets a turn only if a foe is still to act, after blows code told or a last "> Combat:" line that took the tracker on to it (#138).
export async function playOrders(e, mode, on, { beat = BEAT_MS, wait = RUN_WAIT_MS } = {}) {
  const orders = e.orders.map((o) => ({ k: String(o.k), line: String(o.line ?? "") }));
  for (const line of String(e.text ?? "").split("\n")) {      // "> Heal:" lines (#94): no part of the run's order
    if (HEAL.test(line)) { try { await healLine(line, mode); } catch (err) { console.error("Malus fight |", line, err); } }
  }
  if (on) for (const line of String(e.text ?? "").split("\n")) {   // the reply's "> Test for <PC>: Attack on ..." lines, as before
    try {
      if (parseAttackLine(line) || parseDamageLine(line)) continue;
      const shut = testShotRefusal(line);
      if (shut) await tellDM(mode, shut); else noteTestLine(line);
    } catch (err) { console.error("Malus fight |", line, err); }
  }
  if (e.doSeq != null) { try { await globalThis.MalusNPC?.ran?.(e.doSeq, 60000); } catch {} }   // the leading moves first
  Object.assign(RUN, { on: true, mode, orders, i: 0, n: 0, stopped: false, told: 0, last: null, began: Number(e.began ?? e.t) || Infinity, t: Number(e.t) || 0 });
  const notes = [];
  const turnNow = () => { const c = fightOn(playersScene()); return c ? `${c.id}:${c.round}:${c.combatant?.tokenId}` : ""; };
  let reached = false;               // the last line took the tracker on to another turn
  try {
    for (let i = 0; i < orders.length && !RUN.stopped; i++) {
      if (halted()) {   // (tellDM names the lines after RUN.i: this one was not played either)
        RUN.i = i - 1;
        await tellDM(mode, haltedLine(fightOn(playersScene())?.combatant?.name));
        break;
      }
      RUN.i = i;
      const { k, line } = orders[i], was = turnNow();
      try {
        if (k === "combat") {
          const cmd = line.replace(/^\s*>\s*Combat\s*:\s*/i, "").replace(/\*+/g, "").trim();
          if (cmd && !globalThis.MalusCombat?.line) throw new Error("the combat lines are not loaded in the table's window");
          const note = cmd ? await globalThis.MalusCombat.line(cmd) : null;
          if (note && combatRefused(note)) await tellDM(mode, `${note}`);
          else if (note) notes.push(note);
          reached = turnNow() !== was;
        } else if (k === "move") {
          const said = String((await globalThis.MalusNPC?.runLine?.("move", { text: line }, { scene: playersScene() })) ?? "failed: the NPC state is not loaded in the table's window");
          const walk = shortWalk(said);
          // (its own attack comes before the turn passes: that needs the reach it did not get, so the run stops there as ever)
          if (walk && strikesNext(orders, i, walk.split(" walked ")[0])) await tellDM(mode, fellShort(line.trim().replace(/\*+/g, ""), walk));
          else if (walk) notes.push(walk);
          else if (!/^ok\b/i.test(said)) await tellDM(mode, refusedLine(line.trim().replace(/\*+/g, ""), said.replace(/^(?:failed|refused):\s*/i, "")));
          // (a fact a walk that worked gives, a charge's Advantage, is in the attack's own result line: no turn for it)
        } else if (k === "cast" || k === "channel" || k === "pray") {
          await magicLine(line, mode);   // magic.js tells the DM itself (a refusal or its one answer); waited for, in order
        } else if (k === "damage") {
          const d = parseDamageLine(line);
          if (!on) await tellDM(mode, offLine(line.trim().replace(/\*+/g, "")));
          else if (d) await namedDamage(d, mode, { began: e.began != null ? Number(e.began) * 1000 : null, line });
        } else if (k === "attack") {
          const a = parseAttackLine(line);
          if (!on) { await tellDM(mode, offLine(line.trim().replace(/\*+/g, ""))); continue; }
          if (!a) continue;
          // a "> Combat: start" before it in the same reply: the fight is on first, so the round counts
          if (orders.slice(0, i).some((o) => o.k === "combat" && /Combat\s*:\s*(?:start|begin)\b/i.test(o.line))) await until(() => fightOn(playersScene()), 15000, 250);
          if (await onceARound(a, line, mode)) continue;
          const n0 = RUN.n, told0 = RUN.told;
          await npcAttack(a, mode);
          if (!(await until(() => RUN.n > n0, wait, 200))) await tellDM(mode, waitedLine(line.replace(/\*+/g, ""), Math.round(wait / 60000)));
          if (RUN.told > told0 && !RUN.stopped && i < orders.length - 1) await sleep(beat);   // the beat after a blow code told
        }
      } catch (err) {
        console.error("Malus fight |", line, err);
        await tellDM(mode, refusedLine(line.trim().replace(/^>\s*/, "> "), `it failed in Foundry (${err?.message ?? err}).`));
      }
    }
  } finally {
    const { told, stopped, last } = RUN, dropped = halted();
    RUN.on = false;
    try {
      await playedRun(RUN);
      const SH = "\n[Turn sheets, from the DM Helper.";   // (as combat.js runAll: the sheets go last)
      const plain = notes.map((n) => (n.includes(SH) ? n.slice(0, n.indexOf(SH)) : n)), sheets = notes.filter((n) => n.includes(SH)).map((n) => n.slice(n.indexOf(SH)));
      const scene = playersScene(), alone = globalThis.MalusNPC?.alone?.(fightOn(scene)) ?? null;
      const goOn = !stopped && !dropped && (told || (reached && (alone || orders.at(-1)?.k === "combat")));
      const next = (note) => wake(mode, scene, false, last?.blow ?? null, told > 0, note);
      // in a fight no player character stands in, what a walk came to goes with whose turn it is and who is near (#226)
      const both = alone && goOn && notes.length > 0 && !sheets.length;
      if (notes.length && !(both && await next(plain.join(" ")))) await tellDM(mode, plain.join(" ") + (sheets.length ? sheets.at(-1) : ""));
      else if (!notes.length && goOn) await next("");
    } catch (err) { console.error("Malus fight | run end", err); }
  }
}
