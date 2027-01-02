// Fights by code (fight.js), a part: Fortune around a hit: a nemesis's lost defence held for the DM, a player's spend after the hit landed or the attack's turn passed.
// fight.js holds the map of the parts and passes on what other files import.
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { lateSpend, lateFact, spendKind, markLanded, markTurn, usedOf } from "./late-spend.js";   // a Fortune spend after the hit landed (#105), or after its turn (#169)
import { locationName } from "./fight-lines.js";
import { fireOf, settle } from "./fight-settle.js";
import { nameOf, isPCActor, sceneOf, tellDM, targetTokenId, recs, G, fortuneOf, until, playerName, sleep } from "./fight-table.js";
import { holdLine, waitLine } from "./fight-words.js";
import { gmReaders } from "./gm-lines.js";   // who reads a line for the Gamemaster (#168)

// -------- a nemesis's Fortune (nemesis traits #98 Build 2, brief nemesis-traits.md): a leader with Fortune left who
// lost a defence has the hit held, as a PC's is, and the DM's next prompt says so. "> Do: luck <leader>, reroll | sl"
// spends (nemesis.js runs the system's own reroll, and the new result settles here as any result does); any other
// reply lets the hit land as rolled: the bridge sends one chore when the reply to that prompt has ended, after the
// reply's own Do lines (bridge.py _luck_pass; do.js hands it to luckPass), or LUCK_MS with no reply at all. Nothing
// is held when he has none left, or when there was no defence to roll again.
export const LUCK_MS = 300000;
export async function luckHold(r, hid, ot) {
  if (r.luck?.done || r.take) return false;
  if (r.luck) {                                   // another result of the same attack came while it waits (a PC's own spend)
    r.timer = setTimeout(() => luckPass(hid), Math.max(1000, r.luck.until - Date.now()));
    return true;
  }
  const N = globalThis.MalusNemesis;
  const D = ot.defenderTest, A = ot.attackerTest, res = ot.result ?? {};
  if (!N?.fortuneFor || !D || D.context?.unopposed || isPCActor(D.actor)) return false;
  const scene = sceneOf(D.context?.speaker) ?? sceneOf(A?.context?.speaker);
  const td = scene?.tokens?.get?.(targetTokenId(hid) ?? D.context?.speaker?.token) ?? null;
  const who = td ? N.fortuneFor(td) : null;
  if (!who || who.left <= 0) return false;
  r.luck = { at: Date.now(), until: Date.now() + LUCK_MS, tokenId: td.id, done: false };
  r.timer = setTimeout(() => luckPass(hid), LUCK_MS);
  const failedDef = D.failed === true || D.result?.outcome === "failure";
  await tellDM(r.mode, N.engine.holdLine(who.rec, N.sessionId(), { attacker: A?.context?.speaker?.alias ?? nameOf(A?.actor), token: td.name,
    damage: res.damage?.value ?? null, ...fireOf(A), atkTarget: Number(A?.result?.target ?? 0), loc: locationName(res.hitloc?.value ?? "body", D?.actor), crit: !!A?.result?.critical, defRoll: D.result?.roll ?? "?",
    defTarget: D.result?.target ?? "?", defSL: Number(D.result?.SL ?? 0), atkSL: Number(A?.result?.SL ?? 0), defFailed: failedDef }));
  return true;
}
// no spend: the hit lands as rolled (hid: one attack; none: every one waiting in that mode)
export function luckPass(hid = null, mode = null) {
  for (const r of hid ? [recs.get(hid)] : [...recs.values()]) {
    if (!r?.luck || r.luck.done || (mode && r.mode !== mode)) continue;
    r.luck.done = true;
    clearTimeout(r.timer);
    settle(r.id).catch((e) => console.error("Malus fight | settle", e));
  }
}
// a luck line took it: the new result settles it; should the system post none, the first lands after all
export function luckTaken(hid) {
  const r = recs.get(hid);
  if (!r?.luck || r.luck.done) return false;
  r.luck.done = r.luck.spent = true;
  clearTimeout(r.timer);
  r.timer = setTimeout(() => settle(hid).catch((e) => console.error("Malus fight | settle", e)), 20000);
  return true;
}
// Is this test a side of an attack the engine knows? -> {hid, landed, held} or null (nemesis.js, before a spend)
export function luckFor(testMessageId, tokenId = null) {
  const idOf = (T) => T?.message?.id ?? T?.context?.messageId ?? null;
  for (const r of [...recs.values()].reverse()) {
    let ot = null;
    try { ot = G().messages.get(r.result)?.system?.opposedTest ?? null; } catch {}
    const mine = ot && [idOf(ot.attackerTest), idOf(ot.defenderTest)].includes(testMessageId);
    if (mine || (r.luck && !r.luck.done && tokenId && r.luck.tokenId === tokenId)) return { hid: r.id, landed: !!r.applied, held: !!r.luck && !r.luck.done };
  }
  return null;
}
// A spend on a test of an attack whose hit had landed (#105 B1, B3): what the PC paid since the hit landed comes back
// (Fortune +1, or Corruption -1 for a Dark Deal), the player gets one private line, the DM one digest fact, no turn.
const corruptionOf = (a) => Number(a?.system?.status?.corruption?.value ?? 0);
export const poolsOf = (a) => ({ fortune: fortuneOf(a), corruption: corruptionOf(a), used: null });
export async function lateBack(r, ot) {
  for (const [T, side] of [[ot?.defenderTest, "def"], [ot?.attackerTest, "atk"]]) {
    const a = T?.actor, was = a && isPCActor(a) ? r.pools?.[a.uuid] : null;
    if (!was || !(await payBack(a, T, was, r.mode))) continue;
    was.used = { ...(T?.fortuneUsed ?? {}) };
    const m = T?.message ?? (T?.context?.messageId ? G().messages.get(T.context.messageId) : null);
    if (side === "def" && m) await markLanded(m, { actor: a.uuid, skill: lateSkill(T), hid: r.id });
  }
}
// A spend on a PC's attack whose turn has passed (#169). late: late-spend.js lateTurn's answer. The new card, a reroll's,
// carries the old turn's mark on, so a second spend on it is late too.
export async function turnBack(T, late, mode) {
  const a = T?.actor;
  if (!a || !isPCActor(a)) return;
  await payBack(a, T, late.mark, mode, late.what);
  await markTurn(T, late.mark, poolsOf(a), late.mark.until);
}
// What this test's own spend cost since `was` ({fortune, corruption, used}) goes back to the sheet, the player gets one
// line and the DM's digest one fact. pressed: "reroll" | "+1 SL", on an attack whose turn has passed (#169); null for a hit
// that had landed (#105). -> was anything paid?
async function payBack(a, T, was, mode, pressed = null) {
  // the system takes the point in the player's window before it rolls again: give its update a moment to arrive
  await until(() => fortuneOf(a) < was.fortune || corruptionOf(a) > was.corruption, 1500);
  const turn = !!pressed;
  if (turn) await sleep(500);   // rounds later the pool may be lower already, by a spend on another roll
  // only this test's own spend: its fortuneUsed changed since (a point spent on another roll meanwhile is not given back),
  // or Corruption rose (a Dark Deal); a system that keeps no fortuneUsed is read by the pool alone
  const now = turn ? usedOf(T) : T?.fortuneUsed;
  const ownSpend = !now || (!!now.reroll && !was.used?.reroll) || (!!now.SL && !was.used?.SL);
  const drop = ownSpend ? was.fortune - fortuneOf(a) : 0;
  // rounds may lie between an attack and its late spend, and other Corruption in them: that is no Dark Deal on this roll
  const kind = spendKind({ fortuneDrop: drop, corruptionRise: turn && drop > 0 ? 0 : corruptionOf(a) - was.corruption });
  const back = lateSpend({ applied: !turn, turn, kind });
  if (!back) return false;
  const what = pressed ?? (now?.SL && !was.used?.SL ? "+1 SL" : "reroll");
  if (back.fortune) await a.update({ "system.status.fortune.value": Math.min(was.fortune, fortuneOf(a) + back.fortune) });
  if (back.corruption) await a.update({ "system.status.corruption.value": Math.max(was.corruption, corruptionOf(a) + back.corruption) });
  await whisperPlayer(a, back.words);
  try { globalThis.DMHelperWatch?.say?.(lateFact({ pc: nameOf(a), what, kind, turn }), mode); } catch (e) { console.warn("Malus fight | late fact", e); }
  return true;
}
export const lateSkill = (T) => { try { return String(T?.skill?.name ?? T?.item?.name ?? ""); } catch { return ""; } };
// one private line to the PC's own player(s); a card code makes, never a turn (made-by.js marks it "code")
async function whisperPlayer(actor, words) {
  try {
    const users = G().users?.contents ?? [...(G().users ?? [])];
    let to = users.filter((u) => !u.isGM && actor.testUserPermission?.(u, "OWNER")).map((u) => u.id);
    // a PC no player login has: whoever keeps the table gets it; never an empty list (that would post it to everyone)
    const keepers = to.length ? [] : gmReaders("fight-luck", users), hidden = users.find((u) => u.isGM && u.name === "Claude")?.id;
    if (!to.length) to = keepers.filter((id) => id !== hidden);
    if (!to.length) to = keepers;
    if (!to.length) return;
    await globalThis.ChatMessage.create({ content: `<p><b>Fortune:</b> ${words}</p>`, speaker: { alias: "DM Helper" }, whisper: to });
  } catch (e) { console.warn("Malus fight | late whisper", e); }
}
// the DM's digest hears of a held hit, and of its end (watch.js "hold" events; watch.py prints only one still waiting)
export function holdSay(r, def, moment = false, on = "") {   // on: the vehicle hit, when def is its driver (#129)
  r.held = true;
  const line = holdLine({ pc: on || nameOf(def), player: playerName(def), seconds: (r.until - Date.now()) / 1000, moment });
  try { globalThis.DMHelperWatch?.hold?.({ id: r.id, line, until: r.until, mode: r.mode }); } catch (e) { console.warn("Malus fight | hold", e); }
}
// ... and of a blow that waits for a player's defence (#209): the next prompt alone says so
export function waitSay(r, foe, actor, at) {
  r.waitSaid = true;
  try { globalThis.DMHelperWatch?.hold?.({ id: `${r.id}:defence`, line: waitLine({ foe, pc: at, player: playerName(actor) }), until: Date.now() + 15 * 60e3, mode: r.mode }); } catch (e) { console.warn("Malus fight | hold", e); }
}
export function waitEnd(r) {
  if (!r.waitSaid) return;
  r.waitSaid = false;
  try { globalThis.DMHelperWatch?.hold?.({ id: `${r.id}:defence`, done: true, mode: r.mode }); } catch (e) { console.warn("Malus fight | hold", e); }
}
export function holdEnd(r) {
  if (!r.held || r.endedAt) return;
  r.endedAt = Date.now();
  try { globalThis.DMHelperWatch?.hold?.({ id: r.id, done: true, mode: r.mode }); } catch (e) { console.warn("Malus fight | hold", e); }
}
